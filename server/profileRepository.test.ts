// @vitest-environment node
// Tests My Profile against the local SQLite database (run `npm run db:migrate` first).
// Every record created here starts with "TEST-" and is deleted afterwards, so your own data is not touched.
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { createApp } from './app'
import { prisma } from './db'
import {
  addSkills,
  createItem,
  deleteItem,
  deleteSkill,
  getProfileData,
  listSection,
  ProfileNotFoundError,
  ProfileValidationError,
  updateItem,
} from './profileRepository'

const job = {
  title: 'TEST-Data Analyst Intern',
  organization: 'TEST-Truist',
  employmentType: 'Internship',
  location: 'Charlotte, NC',
  locationType: 'Hybrid',
  startMonth: '2026-03',
  endMonth: '',
  current: true,
  description: '- Built dashboards\n- Cleaned data',
  skills: ['SQL', 'sql', ' Excel '],
}

afterAll(async () => {
  const test = { startsWith: 'TEST-' }
  await prisma.experience.deleteMany({ where: { title: test } })
  await prisma.education.deleteMany({ where: { school: test } })
  await prisma.certification.deleteMany({ where: { name: test } })
  await prisma.project.deleteMany({ where: { name: test } })
  await prisma.organization.deleteMany({ where: { name: test } })
  await prisma.profileSkill.deleteMany({ where: { name: test } })
  await prisma.$disconnect()
})

describe('profile repository', () => {
  it('saves an experience with cleaned skills and keeps line breaks in the description', async () => {
    const created = await createItem('experience', job)
    expect(created).toMatchObject({ title: 'TEST-Data Analyst Intern', current: true, endMonth: '', skills: ['SQL', 'Excel'] })
    expect(created).not.toHaveProperty('createdAt')
    expect((created as { description: string }).description).toBe('- Built dashboards\n- Cleaned data')

    const row = await prisma.experience.findUnique({ where: { id: created.id } })
    expect(row?.skills).toBe('["SQL","Excel"]')
    expect((await listSection('experience')).some((e) => e.id === created.id)).toBe(true)
  })

  it('rejects missing fields, bad dates, and unknown types, and saves nothing', async () => {
    const before = await prisma.experience.count()
    await expect(createItem('experience', { ...job, title: ' ', current: false, endMonth: '2025-01', employmentType: 'Gig' })).rejects.toMatchObject({
      errors: {
        title: 'Please enter a title.',
        endMonth: "The end date can't be before the start date.",
        employmentType: expect.stringContaining('Full-time'),
      },
    })
    await expect(createItem('experience', { ...job, current: false, endMonth: '' })).rejects.toMatchObject({
      errors: { endMonth: 'Pick an end date, or check that this is current.' },
    })
    await expect(createItem('experience', { ...job, startMonth: '2026-13' })).rejects.toBeInstanceOf(ProfileValidationError)
    expect(await prisma.experience.count()).toBe(before)
  })

  it('checks certification links and dates', async () => {
    await expect(createItem('certifications', {
      name: 'TEST-Cert', issuer: 'Google', issueMonth: '2026-05', expirationMonth: '2026-01', credentialUrl: 'javascript:alert(1)',
    })).rejects.toMatchObject({
      errors: { expirationMonth: expect.any(String), credentialUrl: 'Enter a full link starting with https://' },
    })
    const cert = await createItem('certifications', {
      name: 'TEST-Google Data Analytics', issuer: 'Google', issueMonth: '2026-05', credentialUrl: 'https://coursera.org/verify/X1',
    })
    expect(cert).toMatchObject({ expirationMonth: '', skills: [] })
  })

  it('updates an item, and 404s for an id or section that does not exist', async () => {
    const created = await createItem('education', { school: 'TEST-UNC Charlotte', degree: 'B.S.' })
    const updated = await updateItem('education', created.id, { school: 'TEST-UNC Charlotte', degree: 'B.S.', fieldOfStudy: 'Economics' })
    expect(updated).toMatchObject({ id: created.id, fieldOfStudy: 'Economics' })

    await expect(updateItem('education', 'nope', { school: 'TEST-X' })).rejects.toBeInstanceOf(ProfileNotFoundError)
    await expect(deleteItem('education', 'nope')).rejects.toBeInstanceOf(ProfileNotFoundError)
    await expect(listSection('hobbies')).rejects.toBeInstanceOf(ProfileNotFoundError)
  })

  it('links a project to an experience, and unlinks it when the experience is deleted', async () => {
    const exp = await createItem('experience', job)
    await expect(createItem('projects', { name: 'TEST-Bad link', associatedWith: 'experience:missing' })).rejects.toMatchObject({
      errors: { associatedWith: expect.any(String) },
    })
    const project = await createItem('projects', { name: 'TEST-Dashboard', associatedWith: `experience:${exp.id}`, skills: ['Power BI'] })
    await deleteItem('experience', exp.id)
    expect((await prisma.project.findUnique({ where: { id: project.id } }))?.associatedWith).toBe('')
  })

  it('adds skills once (ignoring case) and deletes them', async () => {
    const first = await addSkills({ names: ['TEST-Python', 'TEST-python', 'TEST-SQL'], source: 'resume' })
    expect(first.map((s) => [s.name, s.source])).toEqual([['TEST-Python', 'resume'], ['TEST-SQL', 'resume']])
    const again = await addSkills({ name: 'test-PYTHON' })
    expect(again).toEqual([]) // already on the profile

    await expect(addSkills({ name: 'TEST-X', source: 'linkedin' })).rejects.toBeInstanceOf(ProfileValidationError)
    await expect(addSkills({ name: '  ' })).rejects.toMatchObject({ errors: { name: 'Please enter a skill.' } })

    await deleteSkill(first[0].id)
    expect((await getProfileData()).skills.some((s) => s.id === first[0].id)).toBe(false)
    await expect(deleteSkill(first[0].id)).rejects.toBeInstanceOf(ProfileNotFoundError)
  })
})

describe('/api/profile routes', () => {
  let server: Server | undefined
  afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())))

  async function start() {
    server = createApp().listen(0, '127.0.0.1')
    await new Promise((r) => server!.once('listening', r))
    const { port } = server.address() as AddressInfo
    return (path: string, init: RequestInit = {}) =>
      fetch(`http://127.0.0.1:${port}${path}`, { ...init, headers: init.body ? { 'Content-Type': 'application/json' } : undefined })
  }

  it('creates, updates, lists, and deletes through the API', async () => {
    const api = await start()
    const created = await api('/api/profile/organizations', { method: 'POST', body: JSON.stringify({ name: 'TEST-Economics Club', position: 'Treasurer' }) })
    expect(created.status).toBe(201)
    const org = await created.json()

    const updated = await api(`/api/profile/organizations/${org.id}`, { method: 'PUT', body: JSON.stringify({ name: 'TEST-Economics Club', position: 'President' }) })
    expect((await updated.json()).position).toBe('President')

    const all = await (await api('/api/profile')).json()
    expect(Object.keys(all)).toEqual(['experience', 'education', 'certifications', 'projects', 'organizations', 'skills'])
    expect(all.organizations.some((o: { id: string }) => o.id === org.id)).toBe(true)

    expect((await api(`/api/profile/organizations/${org.id}`, { method: 'DELETE' })).status).toBe(204)
    expect((await api(`/api/profile/organizations/${org.id}`, { method: 'DELETE' })).status).toBe(404)
  })

  it('replies 400 with field messages, and 404 for an unknown section', async () => {
    const api = await start()
    const bad = await api('/api/profile/projects', { method: 'POST', body: JSON.stringify({ name: '', url: 'not a link' }) })
    expect(bad.status).toBe(400)
    expect((await bad.json()).errors).toEqual({ name: 'Please enter a project name.', url: 'Enter a full link starting with https://' })

    const unknown = await api('/api/profile/hobbies')
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toEqual({ error: 'Unknown profile section "hobbies".' })
  })

  it('adds resume skills and returns only the new ones', async () => {
    const api = await start()
    const res = await api('/api/profile/skills', { method: 'POST', body: JSON.stringify({ names: ['TEST-Tableau', 'TEST-C++'], source: 'resume' }) })
    expect(res.status).toBe(201)
    expect((await res.json()).map((s: { name: string }) => s.name)).toEqual(['TEST-Tableau', 'TEST-C++'])
  })
})
