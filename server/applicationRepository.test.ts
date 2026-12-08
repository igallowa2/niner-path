// @vitest-environment node
// Tests the data-access layer against the local SQLite database (run `npm run db:migrate` first).
// Every record created here starts with "TEST-" (or belongs to a test user) and is deleted afterwards,
// so your own data is not touched.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ApplicationInput } from '../src/types'
import {
  createApplication,
  deleteApplication,
  listApplications,
  NotFoundError,
  toApplicationInput,
  updateApplicationStatus,
  ValidationError,
} from './applicationRepository'
import { prisma } from './db'

const valid: ApplicationInput = {
  company: 'TEST-Duke Energy',
  role: 'Cybersecurity Intern',
  location: 'Charlotte, NC',
  jobType: 'Internship',
  industry: 'Energy',
  deadline: '2026-12-01',
  status: 'Saved',
  postingUrl: 'https://example.com/job',
}

// Two test users, so we can check that one can't see or change the other's applications.
let userId = ''
let otherUserId = ''

beforeAll(async () => {
  const run = randomUUID()
  userId = (await prisma.user.create({ data: { email: `test-repo-${run}@example.test`, passwordHash: 'x' } })).id
  otherUserId = (await prisma.user.create({ data: { email: `test-repo-other-${run}@example.test`, passwordHash: 'x' } })).id
})

afterAll(async () => {
  // Deleting the users also deletes their applications (ON DELETE CASCADE).
  await prisma.user.deleteMany({ where: { id: { in: [userId, otherUserId] } } })
  await prisma.jobApplication.deleteMany({ where: { company: { startsWith: 'TEST-' } } })
  await prisma.$disconnect()
})

describe('application repository', () => {
  it('saves a valid application with a first timeline entry', async () => {
    const created = await createApplication(userId, valid)
    expect(created.id).toBeTruthy()
    expect(created.status).toBe('Saved')
    expect(created.timeline).toHaveLength(1)

    const all = await listApplications(userId)
    expect(all.find((a) => a.id === created.id)?.company).toBe('TEST-Duke Energy')
  })

  it('keeps data in the database (a fresh query finds it)', async () => {
    const created = await createApplication(userId, { ...valid, company: 'TEST-Persist Co' })
    const row = await prisma.jobApplication.findUnique({ where: { id: created.id } })
    expect(row?.role).toBe('Cybersecurity Intern')
  })

  it('rejects a blank company and role and saves nothing', async () => {
    const before = (await listApplications(userId)).length
    await expect(createApplication(userId, { ...valid, company: ' ', role: '' })).rejects.toBeInstanceOf(ValidationError)
    expect((await listApplications(userId)).length).toBe(before)
  })

  it('rejects a bad posting link', async () => {
    await expect(createApplication(userId, { ...valid, postingUrl: 'truist jobs' })).rejects.toMatchObject({
      errors: { postingUrl: expect.any(String) },
    })
  })

  it('rejects an unknown status or job type', async () => {
    const bad = toApplicationInput({ ...valid, status: 'Hired', jobType: 'Gig' })
    await expect(createApplication(userId, bad)).rejects.toMatchObject({
      errors: { status: expect.any(String), jobType: expect.any(String) },
    })
  })

  it('updates the status and adds it to the timeline', async () => {
    const created = await createApplication(userId, { ...valid, company: 'TEST-Status Co' })
    const updated = await updateApplicationStatus(userId, created.id, 'Applied')
    expect(updated.status).toBe('Applied')
    expect(updated.timeline.map((t) => t.status)).toEqual(['Saved', 'Applied'])
  })

  it('returns NotFoundError for an id that does not exist', async () => {
    await expect(updateApplicationStatus(userId, 'does-not-exist', 'Applied')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('deletes an application and its timeline', async () => {
    const created = await createApplication(userId, { ...valid, company: 'TEST-Delete Co' })
    await updateApplicationStatus(userId, created.id, 'Applied')
    await deleteApplication(userId, created.id)

    expect(await prisma.jobApplication.findUnique({ where: { id: created.id } })).toBeNull()
    expect(await prisma.statusChange.count({ where: { applicationId: created.id } })).toBe(0)
  })

  it("only lists, updates, and deletes the user's own applications", async () => {
    const mine = await createApplication(userId, { ...valid, company: 'TEST-Mine Co' })

    expect((await listApplications(otherUserId)).map((a) => a.id)).not.toContain(mine.id)
    await expect(updateApplicationStatus(otherUserId, mine.id, 'Offer')).rejects.toBeInstanceOf(NotFoundError)
    await expect(deleteApplication(otherUserId, mine.id)).rejects.toBeInstanceOf(NotFoundError)

    const stillThere = await prisma.jobApplication.findUnique({ where: { id: mine.id } })
    expect(stillThere?.status).toBe('Saved')
  })

  it('returns NotFoundError when deleting an id that does not exist', async () => {
    await expect(deleteApplication(userId, 'does-not-exist')).rejects.toBeInstanceOf(NotFoundError)
  })
})
