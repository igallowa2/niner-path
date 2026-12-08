import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { clearCatalogCache } from '../lib/catalog/data'
import { finishOnboardingForTest } from '../test/profile'
import type { Application } from '../types'
import { createSampleState, sampleApplications } from './mockData'
import { reducer } from './reducer'
import {
  boardCardDate,
  getGettingStarted,
  getKeyDate,
  getNeedsAttentionCount,
  getRecommendations,
  getUpcomingDeadlines,
  keyDateLabel,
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
    ...createSampleState(TODAY, ['Excel'], NOW),
  }
}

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

  it('lists application dates and RSVPd events in the next two weeks, soonest first', () => {
    const titles = getUpcomingDeadlines(sampleState(), NOW).map((d) => d.title)
    expect(titles).toEqual([
      'Apply to Bank of America',
      'Charlotte Finance Career Fair',
      'Interview with Truist',
      "Reply to Lowe's offer",
      'Economics Club market roundtable',
    ])
  })

  it('recommends a missing skill, an event about a tracked company, and a club for the goal', () => {
    const { skill, event, club } = getRecommendations(sampleState(), NOW)
    expect(skill?.name).toBe('SQL')
    expect(event?.event.title).toBe('Bank of America analyst info session')
    expect(event?.reason).toBe("Because you're tracking Bank of America")
    expect(club?.club.name).toBe('Data Analytics Society')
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

    // RSVP to an event on the Events page: it shows up in the next two weeks and the RSVP count.
    expect(screen.getByText('2 RSVPs in December')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Events' }))
    await user.click(await screen.findByRole('button', { name: 'RSVP to Bank of America analyst info session' }))
    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByText('3 RSVPs in December')).toBeInTheDocument()
    expect(within(deadlines()).getByText('Bank of America analyst info session')).toBeInTheDocument()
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
