import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from './Onboarding'
import App from '../../App'
import { getProfile, profileSummary } from '../../lib/profile'
import { isOnboardingComplete, loadOnboarding, loadSavedOnboarding, ONBOARDING_KEY } from '../../lib/onboarding'
import { finishOnboardingForTest, TEST_STUDENT } from '../../test/profile'

// Next year, so the test keeps working as years pass.
const GRAD_YEAR = String(new Date().getFullYear() + 1)

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})
afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  const onFinish = vi.fn()
  const onExit = vi.fn()
  const view = render(<Onboarding onFinish={onFinish} onExit={onExit} />)
  return { user: userEvent.setup(), onFinish, onExit, ...view }
}

type User = ReturnType<typeof userEvent.setup>
const continueButton = () => screen.getByRole('button', { name: /^(Continue|Go to my dashboard)/ })
const stepButton = (label: string) =>
  within(screen.getByRole('complementary', { name: 'Onboarding steps' })).getByRole('button', { name: new RegExp(`^${label}`) })

async function fillAccount(user: User) {
  await user.type(screen.getByLabelText(/^First name/), 'Sam')
  await user.type(screen.getByLabelText(/^Last name/), 'Rivera')
  await user.type(screen.getByLabelText(/^UNC Charlotte email/), 'srivera@charlotte.edu')
}

async function fillStudies(user: User) {
  await user.type(screen.getByLabelText(/^Major/), 'Economics')
  await user.selectOptions(screen.getByLabelText('Catalog year'), '2023-2024')
  await user.selectOptions(screen.getByLabelText('Graduation term'), 'December')
  await user.selectOptions(screen.getByLabelText('Graduation year'), GRAD_YEAR)
}

/** Fills in each required field and moves forward until the given step (0-based). */
async function goToStep(user: User, target: number) {
  if (target > 0) {
    await fillAccount(user)
    await user.click(continueButton())
  }
  if (target > 1) {
    await fillStudies(user)
    await user.click(continueButton())
  }
  if (target > 2) {
    await user.type(screen.getByLabelText('Add your skills'), 'Python{Enter}')
    await user.click(continueButton())
  }
  if (target > 3) await user.click(continueButton())
  if (target > 4) {
    await user.type(screen.getByLabelText(/^Roles you’re interested in/), 'Data Analyst, Financial Analyst')
    await user.click(continueButton())
  }
}

describe('Onboarding layout', () => {
  it('starts on step 1 with the shared layout, no Back button, and a 1/6 progress bar', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: 'Let’s get to know you' })).toBeInTheDocument()
    expect(screen.getByText('STEP 1 OF 6')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Onboarding progress' })).toHaveAttribute('aria-valuenow', '1')
    expect(screen.getByRole('heading', { name: 'A plan that grows with you.' })).toBeInTheDocument()
    expect(screen.getByText('Your information stays yours.')).toBeInTheDocument()
    expect(screen.getByText('Contact support')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '← Back' })).not.toBeInTheDocument()
  })

  it('shows each step as in progress, complete, or up next', async () => {
    const { user } = setup()
    expect(stepButton('Account')).toHaveAttribute('aria-current', 'step')
    expect(stepButton('Account')).toHaveTextContent('In progress')
    expect(stepButton('Studies')).toHaveTextContent('Up next')
    expect(stepButton('Studies')).toBeDisabled()

    await goToStep(user, 1)
    expect(stepButton('Account')).toHaveTextContent('Complete')
    expect(stepButton('Studies')).toHaveTextContent('In progress')
    expect(screen.getByText('STEP 2 OF 6')).toBeInTheDocument()

    // A finished step can be opened again from the list.
    await user.click(stepButton('Account'))
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Sam')
  })
})

describe('Onboarding rules', () => {
  it('needs a name and a valid email on step 1', async () => {
    const { user } = setup()
    await user.click(continueButton())
    expect(screen.getByRole('alert')).toHaveTextContent('Add your name and university email to continue.')

    await user.type(screen.getByLabelText(/^First name/), 'Sam')
    await user.type(screen.getByLabelText(/^Last name/), 'Rivera')
    await user.type(screen.getByLabelText(/^UNC Charlotte email/), 'not an email')
    await user.click(continueButton())
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address')
    expect(screen.getByText('STEP 1 OF 6')).toBeInTheDocument()
  })

  it('needs a major and both parts of the graduation term, then a skill, then a role', async () => {
    const { user } = setup()
    await goToStep(user, 1)
    await user.type(screen.getByLabelText(/^Major/), 'Economics')
    await user.selectOptions(screen.getByLabelText('Graduation term'), 'December')
    await user.click(continueButton())
    expect(screen.getByRole('alert')).toHaveTextContent('Add your major and expected graduation term.')

    await user.selectOptions(screen.getByLabelText('Graduation year'), GRAD_YEAR)
    await user.click(continueButton())
    await user.click(continueButton())
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one skill to continue.')

    await user.click(screen.getByRole('button', { name: 'Excel' }))
    await user.click(continueButton())
    await user.click(continueButton()) // Experience is optional
    await user.click(continueButton())
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one role you’re working toward.')
  })

  it('offers catalog years and graduation terms as dropdowns in one format', async () => {
    const { user } = setup()
    await goToStep(user, 1)
    const catalog = screen.getByLabelText('Catalog year')
    expect(within(catalog).getByRole('option', { name: '2023-2024' })).toBeInTheDocument()
    expect(within(screen.getByLabelText('Graduation term')).getAllByRole('option').map((o) => o.textContent))
      .toEqual(['Term', 'Spring (May)', 'Summer (August)', 'Fall (December)'])
  })
})

describe('Onboarding steps', () => {
  it('adds skills by typing or with chips, and removes them', async () => {
    const { user } = setup()
    await goToStep(user, 2)
    expect(screen.getByText('Popular with Economics students')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Add your skills'), 'Python{Enter}')
    await user.click(screen.getByRole('button', { name: 'Excel' }))
    const list = screen.getByRole('list', { name: 'Your skills' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent?.replace('×', ''))).toEqual(['Python', 'Excel'])
    expect(screen.getByRole('button', { name: /Excel/, pressed: true })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove Python' }))
    expect(within(list).queryByText('Python')).not.toBeInTheDocument()
  })

  it('accepts a PDF resume and rejects other files', async () => {
    setup()
    // applyAccept: false lets the test pick a PNG, like choosing "All files" in a real file picker.
    const user = userEvent.setup({ applyAccept: false })
    await goToStep(user, 3)

    await user.upload(screen.getByLabelText(/Upload your resume/), new File(['x'], 'resume.pdf', { type: 'application/pdf' }))
    expect(screen.getByText('resume.pdf')).toBeInTheDocument()

    await user.upload(screen.getByLabelText(/Replace resume/), new File(['x'], 'photo.png', { type: 'image/png' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Your resume must be a PDF.')
    expect(screen.getByText('resume.pdf')).toBeInTheDocument()
  })

  it('keeps the comma while typing several roles, and selects chips', async () => {
    const { user } = setup()
    await goToStep(user, 4)
    const roles = screen.getByLabelText(/^Roles you’re interested in/)
    await user.type(roles, 'Data Analyst, ')
    expect(roles).toHaveValue('Data Analyst, ')

    await user.click(screen.getByRole('button', { name: 'Internship' }))
    expect(screen.getByRole('button', { name: /Internship/ })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Saving and finishing', () => {
  it('saves as you go, so a refresh comes back to the same step with the answers', async () => {
    const { user, unmount } = setup()
    await goToStep(user, 2)
    await user.type(screen.getByLabelText('Add your skills'), 'SQL{Enter}')
    unmount()

    expect(isOnboardingComplete()).toBe(false) // a draft is never "completed"
    render(<Onboarding onFinish={vi.fn()} onExit={vi.fn()} />)
    expect(screen.getByText('STEP 3 OF 6')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Your skills' })).getByText('SQL')).toBeInTheDocument()
    await user.click(stepButton('Studies'))
    expect(screen.getByLabelText('Graduation term')).toHaveValue('December')
    expect(screen.getByLabelText('Graduation year')).toHaveValue(GRAD_YEAR)
  })

  it('marks onboarding complete only on "Go to my dashboard", and updates the profile', async () => {
    const { user, onFinish } = setup()
    await goToStep(user, 5)
    expect(isOnboardingComplete()).toBe(false)
    expect(screen.getByText('Your path is ready, Sam.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Send me occasional personalized updates/ })).not.toBeChecked()
    expect(screen.queryByRole('button', { name: 'Exit preview' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Go to my dashboard/ }))

    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(isOnboardingComplete()).toBe(true)
    expect(loadOnboarding()).toMatchObject({
      firstName: 'Sam',
      catalogYear: '2023-2024',
      graduationTerm: `December ${GRAD_YEAR}`,
      skills: ['Python'],
      targetRoles: ['Data Analyst', 'Financial Analyst'],
    })
    expect(profileSummary(getProfile())).toBe(`Economics · Graduating December ${GRAD_YEAR} · Targeting Data Analyst roles`)
  })

  it('"Edit my profile" opens pre-filled, only saves on finish, and "Exit preview" changes nothing', async () => {
    finishOnboardingForTest()
    const { user, onExit, unmount } = setup()
    expect(screen.getByLabelText(/^First name/)).toHaveValue(TEST_STUDENT.firstName)

    await user.clear(screen.getByLabelText(/^First name/))
    await user.type(screen.getByLabelText(/^First name/), 'Samantha')
    expect(loadOnboarding()?.firstName).toBe('Sam') // not saved until they finish
    await user.click(screen.getByRole('button', { name: 'Exit preview' }))
    expect(onExit).toHaveBeenCalled()
    unmount()

    const second = setup()
    await second.user.clear(screen.getByLabelText(/^First name/))
    await second.user.type(screen.getByLabelText(/^First name/), 'Samantha')
    for (let i = 0; i < 5; i++) await second.user.click(continueButton())
    await second.user.click(screen.getByRole('button', { name: /Go to my dashboard/ }))
    expect(loadOnboarding()?.firstName).toBe('Samantha')
    expect(isOnboardingComplete()).toBe(true)
  })
})

describe('Saved data', () => {
  it('removes old prototype keys and fixes old formats', () => {
    localStorage.setItem('niner-path.profile', '{"firstName":"Old"}')
    localStorage.setItem('niner-path-profile', '{"firstName":"Old"}')
    localStorage.setItem('niner-path-onboarding-extra', '{}')
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify({
      answers: { ...TEST_STUDENT, catalogYear: '2023–2024', graduationTerm: 'Fall 2026' },
      currentStep: 0,
      completedAt: '2026-12-01T00:00:00.000Z',
    }))

    const saved = loadSavedOnboarding()
    expect(saved?.answers.catalogYear).toBe('2023-2024')
    expect(saved?.answers.graduationTerm).toBe('December 2026')
    expect(localStorage.getItem('niner-path.profile')).toBeNull()
    expect(localStorage.getItem('niner-path-profile')).toBeNull()
    expect(localStorage.getItem('niner-path-onboarding-extra')).toBeNull()
  })
})

describe('App: onboarding is the way in', () => {
  function stubApi() {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })))
  }

  it('sends a new student to onboarding, even if they open the Job Tracker', () => {
    stubApi()
    window.location.hash = '#/jobs'
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Let’s get to know you' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Job Tracker' })).not.toBeInTheDocument()
    expect(window.location.hash).toBe('#/onboarding')
  })

  it('opens the requested page for a returning student, with no login and no onboarding', async () => {
    stubApi()
    finishOnboardingForTest()
    window.location.hash = '#/jobs'
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Job Tracker' })).toBeInTheDocument()
    expect(screen.queryByText('STEP 1 OF 6')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument()
  })

  it('finishing onboarding goes to the dashboard', async () => {
    stubApi()
    render(<App />)
    const user = userEvent.setup()
    await goToStep(user, 5)
    await user.click(screen.getByRole('button', { name: /Go to my dashboard/ }))
    expect(await screen.findByRole('heading', { name: 'Your next steps, all in one place.' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/dashboard')
  })
})
