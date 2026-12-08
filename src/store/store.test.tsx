import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { clearCatalogCache } from '../lib/catalog/data'
import { TEST_EVENTS, TEST_EVENTS_REPLY } from '../test/events'
import { finishOnboardingForTest } from '../test/profile'
import type { Application } from '../types'
import { createSampleState, sampleApplications } from './mockData'
import { reducer } from './reducer'
import { EMPTY_PROFILE_DATA } from '../../shared/profile'
import type { CourseIndex } from '../lib/catalog/progress'
import type { Course } from '../lib/catalog/types'
import {
  allSkillsHave,
  boardCardDate,
  eventReason,
  getFeaturedEvents,
  getRsvpCountThisMonth,
  getGettingStarted,
  getKeyDate,
  getNeedsAttentionCount,
  getRecommendations,
  getUpcomingDeadlines,
  getSkillInventory,
  getSkillsToBuild,
  keyDateLabel,
  skillsFromCourses,
} from './selectors'
import type { StoreState } from './types'

const TODAY = '2026-12-08'
const NOW = new Date(2026, 11, 8, 9, 0)

function sampleState(): StoreState {
  return {
    profile: {
      firstName: 'Sam', preferredName: 'Sam', lastName: 'Rivera', major: 'Economics', minor: '',
      graduation: 'December 2026', catalogYear: '2023-2024', targetRole: 'Data Analyst',
      skills: ['Excel'], industries: ['Finance'],
    },
    applications: { status: 'ready', error: '', items: sampleApplications(TODAY) },
    events: { status: 'ready', error: '', items: TEST_EVENTS, sources: { engage: 'ok', campus: 'ok' } },
    profileSections: { status: 'ready', error: '', data: EMPTY_PROFILE_DATA },
    ...createSampleState(['Excel'], NOW),
    goingEventIds: ['campus-fair', 'engage-econ'],
  }
}

const catalogCourse = (code: string, skills: string[]): Course => ({
  code, subject: code.split(' ')[0], number: code.split(' ')[1], title: code, credits: 3, creditsMax: 3, description: '',
  prerequisitesRaw: '', corequisitesRaw: '', prerequisites: null, corequisites: null, prereqStatus: 'none',
  prereqReviewReasons: [], skills, sourceUrl: '',
})
const SKILL_CATALOG: CourseIndex = {
  'ECON 2101': catalogCourse('ECON 2101', ['Economic Analysis', 'Communication']),
  'ECON 3112': catalogCourse('ECON 3112', ['Economic Analysis']),
  'ECON 3125': catalogCourse('ECON 3125', ['Statistics']),
  'FINN 3120': catalogCourse('FINN 3120', ['Finance']),
  'MATH 1120': catalogCourse('MATH 1120', ['Mathematics']),
}

describe('skills from courses', () => {
  const withCourses = (completedCourses: StoreState['degree']['completedCourses'], has = ['Excel', 'communication'], target = ['SQL', 'Finance', 'Statistics']): StoreState => ({
    ...sampleState(),
    degree: { completedCourses },
    skills: { has, target },
  })
  const state = withCourses([
    { code: 'ECON 2101', status: 'completed', grade: 'B' },
    { code: 'ECON 3112', status: 'completed' }, // no grade counts as passing
    { code: 'ECON 3125', status: 'in-progress' }, // not done yet
    { code: 'FINN 3120', status: 'completed', grade: 'F' }, // not passing
    { code: 'MATH 1120', status: 'completed', grade: 'W' }, // withdrew
  ])

  it('lists skills from completed, passing courses with the courses they come from', () => {
    expect(skillsFromCourses(state, SKILL_CATALOG)).toEqual([
      { skill: 'Communication', courses: ['ECON 2101'] },
      { skill: 'Economic Analysis', courses: ['ECON 2101', 'ECON 3112'] },
    ])
    expect(skillsFromCourses(state, {})).toEqual([]) // catalog not loaded yet
  })

  it('uses the best attempt of a repeated course', () => {
    const retaken = withCourses([
      { code: 'FINN 3120', status: 'completed', grade: 'F' },
      { code: 'finn 3120', status: 'completed', grade: 'B' },
    ])
    expect(skillsFromCourses(retaken, SKILL_CATALOG)).toEqual([{ skill: 'Finance', courses: ['FINN 3120'] }])
  })

  it('adds course skills to manual skills without repeats, ignoring case', () => {
    expect(allSkillsHave(state, SKILL_CATALOG)).toEqual(['Excel', 'communication', 'Economic Analysis'])
  })

  it('drops course skills when the course is removed or marked in progress, without touching saved skills', () => {
    const removed = withCourses([{ code: 'ECON 2101', status: 'in-progress' }])
    expect(allSkillsHave(removed, SKILL_CATALOG)).toEqual(['Excel', 'communication'])
    expect(removed.skills.has).toEqual(['Excel', 'communication'])
  })

  it('combines skills from every source once each, with where each came from', () => {
    const withProfile: StoreState = {
      ...state,
      profileSections: {
        status: 'ready',
        error: '',
        data: {
          ...EMPTY_PROFILE_DATA,
          skills: [
            { id: 'p1', name: 'Tableau', source: 'manual', createdAt: '' },
            { id: 'p2', name: 'Python', source: 'resume', createdAt: '' },
            { id: 'p3', name: 'excel', source: 'resume', createdAt: '' }, // already added by hand
          ],
          experience: [{
            id: 'x1', title: 'Analyst Intern', organization: 'Truist', employmentType: 'Internship', location: '', locationType: '',
            startMonth: '2026-05', endMonth: '2026-08', current: false, description: '', skills: ['python', 'Econometrics'],
          }],
          education: [{
            id: 'u1', school: 'UNC Charlotte', degree: '', fieldOfStudy: '', startMonth: '', endMonth: '', activities: '', description: '',
            skills: ['Econometrics'],
          }],
        },
      },
    }
    const inventory = getSkillInventory(withProfile, SKILL_CATALOG)
    expect(inventory.map((e) => [e.name, e.group, e.sources.join(' · ')])).toEqual([
      ['Excel', 'manual', 'Added by you · Your resume'],
      ['communication', 'manual', 'Added by you · ECON 2101'],
      ['Tableau', 'manual', 'Added by you'],
      ['Python', 'resume', 'Your resume · Analyst Intern at Truist'],
      ['Econometrics', 'items', 'Analyst Intern at Truist · UNC Charlotte'],
      ['Economic Analysis', 'courses', 'ECON 2101 · ECON 3112'],
    ])
    expect(inventory[0]).toMatchObject({ localName: 'Excel', profileSkillIds: ['p3'] })
    expect(allSkillsHave(withProfile, SKILL_CATALOG)).toHaveLength(6)
    // A target covered by an experience entry is hidden too.
    expect(getSkillsToBuild({ ...withProfile, skills: { has: [], target: ['econometrics', 'SQL'] } }, SKILL_CATALOG)).toEqual(['SQL'])
  })

  it('hides skills to build that a course already covers, and skips them in recommendations', () => {
    const passedStats = withCourses([{ code: 'ECON 3125', status: 'completed', grade: 'A' }], ['Excel'], ['Statistics', 'SQL'])
    expect(getSkillsToBuild(passedStats, SKILL_CATALOG)).toEqual(['SQL'])
    expect(getRecommendations(passedStats, NOW, SKILL_CATALOG).skill?.name).toBe('SQL')
    expect(getRecommendations(passedStats, NOW).skill?.name).toBe('Statistics') // catalog not loaded yet
  })
})

describe('selectors', () => {
  it('labels each key date the way the board shows it', () => {
    const [boa, , capitalOne, , truist, lowes] = sampleApplications(TODAY)
    expect(keyDateLabel(getKeyDate(boa)!)).toBe('Apply by Dec 10')
    expect(keyDateLabel(getKeyDate(truist)!)).toBe('Interview · Dec 11, 10 AM ET')
    expect(keyDateLabel(getKeyDate(lowes)!)).toBe('Offer reply by Dec 14')
    // Already applied and the deadline passed: show when they applied instead.
    expect(boardCardDate(capitalOne, NOW)).toBe('Applied Nov 26')
  })

  it('counts applications with a key date in the next 7 days as needing attention', () => {
    expect(getNeedsAttentionCount(sampleState(), NOW)).toBe(3) // Bank of America, Truist, Lowe's
  })

  it('lists application dates and events marked Going in the next two weeks, soonest first', () => {
    const deadlines = getUpcomingDeadlines(sampleState(), NOW)
    expect(deadlines.map((d) => d.title)).toEqual([
      'Apply to Bank of America',
      'Interview with Truist', // 10 AM, same time as the fair: applications list first
      'Charlotte Finance Career Fair',
      "Reply to Lowe's offer",
      'Economics Club market roundtable',
    ])
    expect(deadlines[2]).toMatchObject({ date: '2026-12-11', daysLeft: 3, subtext: 'Professional Development · 10 AM - 2 PM' })
  })

  it('recommends a missing skill, an event about a tracked company, and a club for the goal', () => {
    const { skill, event, club } = getRecommendations(sampleState(), NOW)
    expect(skill?.name).toBe('SQL')
    expect(event?.event.title).toBe('Bank of America analyst info session')
    expect(event?.reason).toBe("Because you're tracking Bank of America")
    expect(club?.club.name).toBe('Data Analytics Society')
  })

  it('prefers events hosted by clubs the student joined, then ones matching their interests', () => {
    let state = { ...sampleState(), goingEventIds: [] as string[] }
    state = reducer(state, { type: 'clubs/join', club: { id: '555', name: 'Economics Club', summary: '', engageUrl: '', logoUrl: '', categories: [], interests: [] } })
    const econ = TEST_EVENTS.find((e) => e.id === 'engage-econ')!
    expect(eventReason(state, econ)).toBe('Hosted by Economics Club, a club you joined')
    expect(getRecommendations(state, NOW).event?.event.title).toBe('Economics Club market roundtable')

    state = reducer(state, { type: 'clubs/toggleInterest', interest: 'Sports & Fitness' })
    const yoga = TEST_EVENTS.find((e) => e.id === 'campus-yoga')!
    expect(eventReason(state, yoga)).toBe('Matches your interest in Sports & Fitness')

    // Dashboard row: joined club first, then the tracked company, then interests. Past events and exam dates are skipped.
    expect(getFeaturedEvents(state, NOW).map((e) => e.id)).toEqual(['engage-econ', 'engage-boa', 'campus-yoga'])
  })

  it('counts events marked Going this month and keeps them in the dashboard row', () => {
    const state = sampleState()
    expect(getRsvpCountThisMonth(state, NOW)).toBe(2)
    expect(getFeaturedEvents(state, NOW).slice(0, 2).map((e) => e.id)).toEqual(['campus-fair', 'engage-econ'])
  })

  it('checks off getting started as the student plans next semester', () => {
    let state = sampleState()
    state = { ...state, coursePlan: [] }
    expect(getGettingStarted(state, NOW).done).toBe(2)
    state = reducer(state, { type: 'plan/addCourse', term: 'Spring 2027', course: { code: 'econ 3112', title: 'Econometrics', credits: 3 } })
    expect(getGettingStarted(state, NOW)).toMatchObject({ done: 3, percent: 100 })
    expect(state.coursePlan[0].courses[0].code).toBe('ECON 3112')
  })
})

// ---------- The whole app: changes on one page show up on the dashboard ----------

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function fakeApi() {
  let db: Application[] = sampleApplications(TODAY)
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    if (url === '/api/applications') return json(200, db)
    if (url === '/api/events') return json(200, TEST_EVENTS_REPLY)
    const match = url.match(/^\/api\/applications\/([^/]+)\/status$/)
    if (match && init.method === 'PATCH') {
      const { status } = JSON.parse(String(init.body))
      db = db.map((a) => (a.id === match[1] ? { ...a, status, timeline: [...a.timeline, { status, date: TODAY }] } : a))
      return json(200, db.find((a) => a.id === match[1]))
    }
    return json(404, { error: 'Not found' }) // the course catalog isn't needed here
  }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  localStorage.clear()
  clearCatalogCache()
  window.location.hash = '#/dashboard'
  finishOnboardingForTest()
  fakeApi()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('dashboard stays in sync with the other pages', () => {
  it('updates the board, deadlines, and sidebar badge when an application moves, and when you RSVP', async () => {
    const user = userEvent.setup()
    render(<App />)

    const board = () => screen.getByRole('region', { name: 'Job tracker' })
    const deadlines = () => screen.getByRole('region', { name: 'The next two weeks' })
    const jobTrackerLink = () => screen.getByRole('link', { name: 'Job Tracker' })

    expect(await screen.findByText('6 applications · 3 need attention')).toBeInTheDocument()
    expect(screen.getByText('Sample data')).toBeInTheDocument()
    expect(jobTrackerLink()).toHaveAccessibleDescription('3 applications need attention')
    expect(within(board()).getByRole('region', { name: 'Interviewing, 1' })).toBeInTheDocument()
    expect(within(deadlines()).getByText('Interview with Truist')).toBeInTheDocument()

    // Open Truist from the board, then move it to Offer in the Job Tracker.
    await user.click(within(board()).getByRole('link', { name: /Truist/ }))
    const status = await screen.findByLabelText('Change status for Truist')
    await user.selectOptions(status, 'Offer')
    const truistCard = screen.getByRole('article', { name: 'Truist, Risk Analyst Program' })
    expect(await within(truistCard).findByText('Offer', { selector: '[data-testid="status-badge"]' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByText('6 applications · 2 need attention')).toBeInTheDocument()
    expect(within(board()).getByRole('region', { name: 'Interviewing, 0' })).toBeInTheDocument()
    expect(within(board()).getByRole('region', { name: 'Offer, 2' })).toBeInTheDocument()
    expect(jobTrackerLink()).toHaveAccessibleDescription('2 applications need attention')
    expect(within(deadlines()).queryByText('Interview with Truist')).not.toBeInTheDocument()

    // Mark an event "Going" on the Events page: it shows up in the next two weeks and the RSVP count.
    expect(screen.getByText('0 RSVPs in December')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Events' }))
    const going = await screen.findByRole('button', { name: 'Going to Bank of America analyst info session' })
    expect(going).toHaveAttribute('aria-pressed', 'false')
    await user.click(going)
    expect(going).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByText('1 RSVP in December')).toBeInTheDocument()
    expect(within(deadlines()).getByText('Bank of America analyst info session')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('niner-path.store')!).goingEventIds).toEqual(['engage-boa'])
  }, 20_000) // clicks through four pages, so it needs more than the 5 second default

  it('shows friendly empty states when there is no data', async () => {
    localStorage.setItem('niner-path.store', JSON.stringify({
      usingSampleData: false, degree: { completedCourses: [] }, coursePlan: [], events: [],
      skills: { has: [], target: [] }, involvement: [],
    }))
    vi.stubGlobal('fetch', vi.fn(async (url: string) => json(url === '/api/applications' ? 200 : 404, url === '/api/applications' ? [] : {})))
    render(<App />)

    expect(await screen.findByText('No applications yet. Save a job to start tracking it here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find jobs' })).toHaveAttribute('href', '#/find-jobs')
    expect(screen.getByRole('link', { name: 'Plan courses' })).toHaveAttribute('href', '#/planner')
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '#/events')
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Job Tracker' })).not.toHaveAccessibleDescription()
  })
})
