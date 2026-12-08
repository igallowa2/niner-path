// My Profile with a fake /api/profile (no server or database needed) and a fake resume reader.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  EMPTY_PROFILE_DATA,
  normalizeSectionInput,
  sameSkill,
  type ProfileData,
  type SectionItem,
  type SectionKey,
} from '../../../shared/profile'
import { readResumeText, ResumeError, RESUME_MESSAGES } from '../../lib/resume/extract'
import { finishOnboardingForTest } from '../../test/profile'
import { renderWithStore } from '../../test/renderWithStore'
import { MyProfile } from './ProfilePage'
import { PRIVACY_NOTE } from './ResumeImport'

vi.mock('../../lib/resume/extract', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/resume/extract')>()),
  readResumeText: vi.fn(),
}))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let db: ProfileData
let nextId = 1
const sent: { method: string; url: string; body: unknown }[] = []

function fakeApi(url: string, init: RequestInit = {}): Response {
  const method = init.method ?? 'GET'
  const body = init.body ? JSON.parse(String(init.body)) : undefined
  if (url.startsWith('/api/profile')) sent.push({ method, url, body })
  if (url === '/api/profile') return json(db)
  if (url === '/api/profile/skills' && method === 'POST') {
    const fresh = (body.names as string[]).filter((n) => !db.skills.some((s) => sameSkill(s.name, n)))
    const added = fresh.map((name) => ({ id: `s${nextId++}`, name, source: body.source, createdAt: '2026-12-08T12:00:00.000Z' }))
    db.skills.push(...added)
    return json(added, 201)
  }
  const skill = url.match(/^\/api\/profile\/skills\/(.+)$/)
  if (skill && method === 'DELETE') {
    db.skills = db.skills.filter((s) => s.id !== skill[1])
    return new Response(null, { status: 204 })
  }
  const m = url.match(/^\/api\/profile\/(\w+)(?:\/(.+))?$/)
  if (m) {
    const section = m[1] as SectionKey
    const list = db[section] as SectionItem<SectionKey>[]
    if (method === 'POST') {
      const item = { ...normalizeSectionInput(section, body), id: `${section}-${nextId++}` }
      list.push(item)
      return json(item, 201)
    }
    if (method === 'PUT') {
      const item = { ...normalizeSectionInput(section, body), id: m[2] }
      ;(db[section] as SectionItem<SectionKey>[]) = list.map((i) => (i.id === m[2] ? item : i))
      return json(item)
    }
    if (method === 'DELETE') {
      ;(db[section] as SectionItem<SectionKey>[]) = list.filter((i) => i.id !== m[2])
      return new Response(null, { status: 204 })
    }
  }
  if (url === '/api/applications') return json([])
  return json({ error: 'Not found' }, 404)
}

const experience = (id: string, extra: Partial<SectionItem<'experience'>>): SectionItem<'experience'> => ({
  id, title: 'Intern', organization: 'Truist', employmentType: 'Internship', location: '', locationType: '',
  startMonth: '2025-06', endMonth: '2025-08', current: false, description: '', skills: [], ...extra,
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 8, 9, 0))
  localStorage.clear()
  finishOnboardingForTest()
  db = structuredClone(EMPTY_PROFILE_DATA)
  nextId = 1
  sent.length = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => fakeApi(url, init)))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function renderProfile() {
  renderWithStore(<MyProfile />)
  await screen.findByRole('heading', { name: 'Experience' })
  return userEvent.setup()
}
const dialog = () => within(screen.getByRole('dialog'))
const section = (name: string) => within(screen.getByRole('region', { name }))

describe('My Profile: layout', () => {
  it('shows the sections in order, each with an empty state', async () => {
    await renderProfile()
    expect(screen.getByRole('heading', { name: 'Sam Rivera', level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Experience', 'Education', 'Licenses & certifications', 'Projects', 'Skills', 'Organizations',
    ])
    expect(section('Experience').getByRole('button', { name: 'Add your first experience' })).toBeInTheDocument()
    expect(section('Projects').getByRole('button', { name: 'Add your first project' })).toBeInTheDocument()
    expect(section('Organizations').getByText('0 items')).toBeInTheDocument()
    // The onboarding skill counts as one the student added.
    expect(section('Skills').getByRole('list', { name: 'Added by you' })).toHaveTextContent('Excel')
  })

  it('shows a clear error with Try again when the profile cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (url === '/api/profile' ? json({ error: 'Database is down.' }, 500) : fakeApi(url, init))))
    renderWithStore(<MyProfile />)
    expect(await screen.findByText('Database is down.')).toBeInTheDocument()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => fakeApi(url, init)))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Experience' })).toBeInTheDocument()
  })
})

describe('My Profile: adding and editing', () => {
  it('adds an experience with checks, a current role, and skills', async () => {
    const user = await renderProfile()
    const addButton = section('Experience').getByRole('button', { name: 'Add experience' })
    await user.click(addButton)
    expect(dialog().getByRole('heading', { name: 'Add experience' })).toBeInTheDocument()
    expect(dialog().getByLabelText(/^Title/)).toHaveFocus()

    // Saving empty shows messages and moves focus to the first problem.
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(dialog().getByText('Please enter a title.')).toBeInTheDocument()
    expect(dialog().getByText('Please enter a company or organization.')).toBeInTheDocument()
    expect(dialog().getByLabelText(/^Title/)).toHaveAttribute('aria-invalid', 'true')
    expect(dialog().getByLabelText(/^Title/)).toHaveFocus()

    await user.type(dialog().getByLabelText(/^Title/), 'Data Analyst Intern')
    await user.selectOptions(dialog().getByLabelText('Employment type'), 'Internship')
    await user.type(dialog().getByLabelText(/^Company or organization/), 'Truist')
    await user.click(dialog().getByLabelText('I currently work here'))
    expect(dialog().queryByRole('group', { name: /End date/ })).not.toBeInTheDocument()
    await user.selectOptions(dialog().getByLabelText('Start date month'), 'March')
    await user.selectOptions(dialog().getByLabelText('Start date year'), '2026')
    await user.selectOptions(dialog().getByLabelText('Location type'), 'Hybrid')
    await user.type(dialog().getByLabelText('Description'), '- Built dashboards')
    for (const skill of ['SQL', 'Excel', 'Power BI']) await user.type(dialog().getByLabelText('Skills'), `${skill}{Enter}`)
    await user.click(dialog().getByRole('button', { name: 'Remove Excel' }))
    await user.type(dialog().getByLabelText('Skills'), 'Workflow Automation{Enter}')
    await user.click(dialog().getByRole('button', { name: 'Save' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(addButton).toHaveFocus() // focus goes back to the + button
    const exp = section('Experience')
    expect(exp.getByRole('heading', { name: 'Data Analyst Intern' })).toBeInTheDocument()
    expect(exp.getByText('Truist · Internship')).toBeInTheDocument()
    expect(exp.getByText(/Mar 2026 - Present · 10 mos/)).toBeInTheDocument()
    expect(exp.getByText('Present')).toBeInTheDocument()
    expect(exp.getByText('1 item')).toBeInTheDocument()

    // Skills under the item: first two, then a count that opens the rest.
    expect(exp.getByText(/SQL, Power BI and/)).toBeInTheDocument()
    await user.click(exp.getByRole('button', { name: '+1 skill' }))
    expect(exp.getByText(/SQL, Power BI and Workflow Automation/)).toBeInTheDocument()

    expect(sent.find((r) => r.method === 'POST')?.body).toMatchObject({
      title: 'Data Analyst Intern', current: true, startMonth: '2026-03', endMonth: '', skills: ['SQL', 'Power BI', 'Workflow Automation'],
    })
    // Item skills count as skills the student has.
    expect(section('Skills').getByRole('list', { name: 'From your experience and projects' })).toHaveTextContent('Data Analyst Intern at Truist')
  })

  it('needs a whole month and year, and an end date after the start', async () => {
    const user = await renderProfile()
    await user.click(section('Experience').getByRole('button', { name: 'Add experience' }))
    await user.type(dialog().getByLabelText(/^Title/), 'Teller')
    await user.type(dialog().getByLabelText(/^Company or organization/), 'Bank')
    await user.selectOptions(dialog().getByLabelText('Start date month'), 'May')
    await user.selectOptions(dialog().getByLabelText('End date month'), 'January')
    await user.selectOptions(dialog().getByLabelText('End date year'), '2024')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(dialog().getByText('Pick a month and year.')).toBeInTheDocument()
    await user.selectOptions(dialog().getByLabelText('Start date year'), '2025')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(dialog().getByText("The end date can't be before the start date.")).toBeInTheDocument()
    expect(sent.some((r) => r.method === 'POST')).toBe(false)
  })

  it('closes with Esc and keeps Tab inside the dialog', async () => {
    const user = await renderProfile()
    const add = section('Projects').getByRole('button', { name: 'Add project' })
    await user.click(add)
    const save = dialog().getByRole('button', { name: 'Save' })
    save.focus()
    await user.tab()
    expect(dialog().getByRole('button', { name: 'Close' })).toHaveFocus() // wrapped around to the first control
    await user.tab({ shift: true })
    expect(save).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(add).toHaveFocus()
  })

  it('pre-fills the first education entry from onboarding', async () => {
    const user = await renderProfile()
    await user.click(section('Education').getByRole('button', { name: 'Add your education' }))
    expect(dialog().getByLabelText(/^School/)).toHaveValue('UNC Charlotte')
    expect(dialog().getByLabelText('Field of study')).toHaveValue('Economics')
    expect(dialog().getByLabelText('End date (or expected) month')).toHaveValue('12')
    expect(dialog().getByLabelText('End date (or expected) year')).toHaveValue('2026')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(section('Education').getByRole('heading', { name: 'UNC Charlotte' })).toBeInTheDocument()
    expect(section('Education').getByText('Dec 2026')).toBeInTheDocument()
  })

  it('edits and deletes an item from edit mode, asking before deleting', async () => {
    db.organizations = [{ id: 'o1', name: 'Economics Club', position: 'Member', startMonth: '2024-09', endMonth: '', current: true, associatedWith: '', description: '' }]
    const user = await renderProfile()
    const orgs = section('Organizations')
    expect(orgs.queryByRole('button', { name: 'Edit Economics Club' })).not.toBeInTheDocument()
    await user.click(orgs.getByRole('button', { name: 'Edit organizations' }))
    expect(orgs.getByRole('button', { name: 'Edit organizations' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(orgs.getByRole('button', { name: 'Edit Economics Club' }))
    expect(dialog().getByLabelText(/^Organization/)).toHaveValue('Economics Club')
    await user.clear(dialog().getByLabelText('Position held'))
    await user.type(dialog().getByLabelText('Position held'), 'Treasurer')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(orgs.getByText('Treasurer')).toBeInTheDocument()
    expect(orgs.getByText('Sep 2024 - Present')).toBeInTheDocument()

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    await user.click(orgs.getByRole('button', { name: 'Edit Economics Club' }))
    await user.click(dialog().getByRole('button', { name: 'Delete organization' }))
    expect(confirm).toHaveBeenCalledWith(`Delete "Economics Club" from your profile? This can't be undone.`)
    expect(screen.getByRole('dialog')).toBeInTheDocument() // said no
    await user.click(dialog().getByRole('button', { name: 'Delete organization' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(orgs.getByRole('button', { name: 'Add your first organization' })).toBeInTheDocument()
  })
})

describe('My Profile: showing items', () => {
  it('groups roles at the same organization with total time and a timeline', async () => {
    db.experience = [
      experience('a', { title: 'Credit Analyst Intern', startMonth: '2025-06', endMonth: '2025-08' }),
      experience('b', { title: 'Data Analyst', employmentType: 'Part-time', startMonth: '2025-09', endMonth: '', current: true }),
      experience('c', { title: 'Cashier', organization: 'Harris Teeter', employmentType: 'Part-time', startMonth: '2023-01', endMonth: '2024-12' }),
    ]
    await renderProfile()
    const exp = section('Experience')
    const roles = within(exp.getByRole('list', { name: 'Roles at Truist' }))
    expect(roles.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Data Analyst', 'Credit Analyst Intern'])
    expect(exp.getByText('1 yr 7 mos')).toBeInTheDocument() // Jun 2025 to Dec 2026
    expect(roles.getByText(/Sep 2025 - Present · 1 yr 4 mos/)).toBeInTheDocument()
    expect(roles.getByText(/Jun 2025 - Aug 2025 · 3 mos/)).toBeInTheDocument()
    expect(exp.getByText(/Jan 2023 - Dec 2024 · 2 yrs/)).toBeInTheDocument()
    expect(exp.getByText('3 items')).toBeInTheDocument()
  })

  it('collapses long descriptions to two lines with more / less', async () => {
    db.projects = [{
      id: 'p1', name: 'Charlotte housing dashboard', startMonth: '2026-01', endMonth: '2026-04', current: false,
      description: '- Cleaned 40,000 rows of county data\n- Built a Power BI dashboard\n- Presented findings to the Economics Club',
      url: 'https://example.com/dashboard', skills: ['Power BI'], associatedWith: '',
    }]
    const user = await renderProfile()
    const projects = section('Projects')
    const more = projects.getByRole('button', { name: '…more' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    expect(projects.getByRole('button', { name: 'less' })).toHaveAttribute('aria-expanded', 'true')
    expect(projects.getByRole('link', { name: /Show project/ })).toHaveAttribute('target', '_blank')
  })

  it('shows credentials with a link that opens in a new tab', async () => {
    db.certifications = [{
      id: 'c1', name: 'Google Data Analytics', issuer: 'Google', issueMonth: '2026-05', expirationMonth: '',
      credentialId: 'ABC123', credentialUrl: 'https://coursera.org/verify/ABC123', skills: [],
    }]
    await renderProfile()
    const certs = section('Licenses & certifications')
    expect(certs.getByText('Issued May 2026')).toBeInTheDocument()
    expect(certs.getByText('Credential ID ABC123')).toBeInTheDocument()
    const link = certs.getByRole('link', { name: /Show credential/ })
    expect(link).toHaveAttribute('href', 'https://coursera.org/verify/ABC123')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})

describe('My Profile: skills', () => {
  it('groups skills by where they came from and adds and removes your own', async () => {
    db.skills = [{ id: 's9', name: 'Tableau', source: 'resume', createdAt: '' }]
    db.education = [{ id: 'u1', school: 'UNC Charlotte', degree: '', fieldOfStudy: '', startMonth: '', endMonth: '', activities: '', description: '', skills: ['Econometrics'] }]
    const user = await renderProfile()
    const skills = section('Skills')
    expect(skills.getByRole('list', { name: 'From your resume' })).toHaveTextContent('Tableau')
    expect(skills.getByRole('list', { name: 'From your experience and projects' })).toHaveTextContent('EconometricsUNC Charlotte')

    await user.click(skills.getByRole('button', { name: 'Add skill' }))
    await user.type(dialog().getByLabelText(/^Skill/), 'excel')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(dialog().getByText('You already have Excel.')).toBeInTheDocument()
    await user.clear(dialog().getByLabelText(/^Skill/))
    await user.type(dialog().getByLabelText(/^Skill/), 'Python')
    await user.click(dialog().getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Added Python.')).toBeInTheDocument()
    expect(skills.getByRole('list', { name: 'Added by you' })).toHaveTextContent('Python')

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(skills.getByRole('button', { name: 'Edit skills' }))
    expect(skills.queryByRole('button', { name: 'Remove Econometrics' })).not.toBeInTheDocument() // comes from an entry
    await user.click(skills.getByRole('button', { name: 'Remove Tableau' }))
    expect(await screen.findByText('Removed Tableau.')).toBeInTheDocument()
    expect(skills.queryByRole('list', { name: 'From your resume' })).not.toBeInTheDocument()
    await user.click(skills.getByRole('button', { name: 'Remove Excel' }))
    expect(skills.getByRole('list', { name: 'Added by you' })).not.toHaveTextContent('Excel')
  })
})

describe('My Profile: import skills from resume', () => {
  const resume = () => new File(['%PDF'], 'Sam Rivera Resume.pdf', { type: 'application/pdf' })

  it('reads the file on this device, then lets you pick the skills to add', async () => {
    db.skills = [{ id: 's1', name: 'SQL', source: 'manual', createdAt: '' }]
    vi.mocked(readResumeText).mockResolvedValue('Skills: Python, SQL, C++, Power BI. Built Excel models.')
    const user = await renderProfile()
    await user.click(screen.getByRole('button', { name: 'Import skills from resume' }))
    expect(dialog().getByText(PRIVACY_NOTE)).toBeInTheDocument()
    await user.upload(dialog().getByLabelText(/Choose your resume/), resume())

    const review = within(await screen.findByRole('group', { name: /We found \d+ skills in Sam Rivera Resume.pdf/ }))
    expect(review.getByRole('checkbox', { name: 'Python' })).toBeChecked()
    expect(review.getByRole('checkbox', { name: 'C++' })).toBeChecked()
    expect(review.getByRole('checkbox', { name: 'Power BI' })).toBeChecked()
    // Already on the profile (SQL added by hand, Excel from onboarding): unchecked and marked.
    expect(review.getByRole('checkbox', { name: 'SQL Already added' })).not.toBeChecked()
    expect(review.getByRole('checkbox', { name: 'SQL Already added' })).toBeDisabled()
    expect(review.getByRole('checkbox', { name: 'Excel Already added' })).not.toBeChecked()

    const checkedBefore = review.getAllByRole('checkbox').filter((c) => (c as HTMLInputElement).checked).length
    await user.click(review.getByRole('checkbox', { name: 'C++' }))
    const addButton = dialog().getByRole('button', { name: `Add ${checkedBefore - 1} skills` })
    await user.click(addButton)

    expect(await screen.findByText(`Added ${checkedBefore - 1} skills from your resume.`)).toBeInTheDocument()
    const post = sent.find((r) => r.url === '/api/profile/skills')!.body as { names: string[]; source: string }
    expect(post.source).toBe('resume')
    expect(post.names).toEqual(expect.arrayContaining(['Python', 'Power BI']))
    expect(post.names).not.toContain('C++')
    expect(post.names).not.toContain('SQL')
    expect(section('Skills').getByRole('list', { name: 'From your resume' })).toHaveTextContent('Power BI')
    // Nothing but the chosen skill names was sent: no file, no resume text.
    expect(JSON.stringify(sent)).not.toContain('Built Excel models')
  })

  it('says so when no skills are found', async () => {
    vi.mocked(readResumeText).mockResolvedValue('Sam Rivera. Charlotte, NC. References available on request.')
    const user = await renderProfile()
    await user.click(screen.getByRole('button', { name: 'Import skills from resume' }))
    await user.upload(dialog().getByLabelText(/Choose your resume/), resume())
    expect(await dialog().findByText(/We didn't find any skills we know/)).toBeInTheDocument()
    await user.click(dialog().getByRole('button', { name: 'Try another file' }))
    expect(dialog().getByLabelText(/Choose your resume/)).toBeInTheDocument()
  })

  it('explains a scanned PDF', async () => {
    vi.mocked(readResumeText).mockRejectedValue(new ResumeError(RESUME_MESSAGES.scanned))
    const user = await renderProfile()
    await user.click(screen.getByRole('button', { name: 'Import skills from resume' }))
    await user.upload(dialog().getByLabelText(/Choose your resume/), resume())
    expect(await dialog().findByRole('alert')).toHaveTextContent(RESUME_MESSAGES.scanned)
  })
})
