import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clearCatalogCache } from '../../lib/catalog/data'
import { STORE_KEY } from '../../store/StoreProvider'
import { TEST_EVENTS, TEST_EVENTS_REPLY, testEvent } from '../../test/events'
import { finishOnboardingForTest } from '../../test/profile'
import { renderWithStore } from '../../test/renderWithStore'
import { EventsPage } from './EventsPage'

const NOW = new Date('2026-12-08T09:00:00-05:00')

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let eventsReply: () => Response
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  localStorage.clear()
  clearCatalogCache()
  finishOnboardingForTest()
  eventsReply = () => json(200, TEST_EVENTS_REPLY)
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/events') return eventsReply()
    if (url === '/api/applications') return json(200, [])
    return json(404, { error: 'Not found' })
  }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const titles = () => screen.queryAllByRole('article').map((a) => a.getAttribute('aria-label'))
const UPCOMING = TEST_EVENTS.filter((e) => e.id !== 'engage-past').map((e) => e.title)

describe('Events page', () => {
  it('lists upcoming events by day in Charlotte time, without past ones', async () => {
    renderWithStore(<EventsPage />)
    expect(await screen.findByText(`${UPCOMING.length} of ${UPCOMING.length} events`)).toBeInTheDocument()
    expect(titles()).toEqual(UPCOMING)
    expect(screen.getByRole('heading', { name: 'Tomorrow · Wednesday, December 9' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Friday, December 11' })).toBeInTheDocument()

    const fair = screen.getByRole('article', { name: 'Charlotte Finance Career Fair' })
    expect(within(fair).getByText('University')).toBeInTheDocument()
    expect(within(fair).getByText(/Dec 11 · 10 AM - 2 PM · Student Union/)).toBeInTheDocument()
    expect(within(fair).getByRole('link', { name: /Campus Events/ })).toHaveAttribute('href', 'https://campusevents.charlotte.edu/event/campus-fair')

    const online = screen.getByRole('article', { name: 'Online Resume Workshop' })
    expect(within(online).getByText('Virtual')).toBeInTheDocument()
    expect(within(online).getByRole('link', { name: 'Join online ↗' })).toHaveAttribute('href', 'https://zoom.example/j/1')
    expect(screen.getByText(/saved in Niner Path only/)).toBeInTheDocument()
  })

  it('filters by category, source, free food, this week, and search', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderWithStore(<EventsPage />)
    await screen.findByText(`${UPCOMING.length} of ${UPCOMING.length} events`)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Category' }), 'Career & Professional')
    expect(titles()).toEqual(['Charlotte Finance Career Fair', 'Online Resume Workshop'])

    await user.click(screen.getByRole('button', { name: 'Student orgs' }))
    expect(titles()).toEqual(['Online Resume Workshop'])
    await user.click(screen.getByRole('button', { name: 'All' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Category' }), '')

    await user.click(screen.getByRole('checkbox', { name: 'Free food' }))
    expect(titles()).toEqual(['Bank of America analyst info session'])
    await user.click(screen.getByRole('checkbox', { name: 'Free food' }))

    await user.click(screen.getByRole('checkbox', { name: 'This week' }))
    expect(titles()).toEqual(['Final Examinations', 'Sunset Yoga', 'Charlotte Finance Career Fair', 'Bank of America analyst info session'])
    await user.click(screen.getByRole('checkbox', { name: 'This week' }))

    await user.type(screen.getByRole('searchbox', { name: 'Search events' }), 'economics club')
    expect(titles()).toEqual(['Economics Club market roundtable'])
  })

  it('shows events from clubs the student joined', async () => {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      usingSampleData: false, degree: { completedCourses: [] }, coursePlan: [], skills: { has: [], target: [] },
      clubInterests: [], goingEventIds: [],
      involvement: [{ id: 'engage-555', name: 'Economics Club', description: '', relatedRoles: [], joined: true, engageUrl: 'https://x' }],
    }))
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderWithStore(<EventsPage />)
    await screen.findByText(`${UPCOMING.length} of ${UPCOMING.length} events`)
    await user.click(screen.getByRole('checkbox', { name: 'Clubs I joined' }))
    expect(titles()).toEqual(['Economics Club market roundtable'])
    expect(screen.getByText('Hosted by Economics Club, a club you joined')).toBeInTheDocument()
  })

  it('saves "Going" in the store', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderWithStore(<EventsPage />)
    await user.click(await screen.findByRole('button', { name: 'Going to Sunset Yoga' }))
    expect(screen.getByRole('button', { name: 'Going to Sunset Yoga' })).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem(STORE_KEY)!).goingEventIds).toEqual(['campus-yoga'])
    await user.click(screen.getByRole('checkbox', { name: 'Going' }))
    expect(titles()).toEqual(['Sunset Yoga'])
  })

  it('says when one site is down, and offers a retry when both are', async () => {
    eventsReply = () => json(200, { events: [testEvent('engage-1', 'Only Event')], sources: { engage: 'ok', campus: 'unavailable' } })
    const { unmount } = renderWithStore(<EventsPage />)
    expect(await screen.findByText(/Campus Events isn't responding, so its events aren't shown/)).toBeInTheDocument()
    unmount()

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    eventsReply = () => json(503, { error: { code: 'upstream', message: "We couldn't load campus events right now. Please try again later." } })
    renderWithStore(<EventsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent("couldn't load campus events")
    eventsReply = () => json(200, TEST_EVENTS_REPLY)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(`${UPCOMING.length} of ${UPCOMING.length} events`)).toBeInTheDocument()
  })
})
