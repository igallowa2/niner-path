import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CatalogClub } from '../../../shared/clubs'
import { clearCatalogCache } from '../../lib/catalog/data'
import { clearClubCache } from '../../lib/clubs'
import { STORE_KEY } from '../../store/StoreProvider'
import { finishOnboardingForTest } from '../../test/profile'
import { renderWithStore } from '../../test/renderWithStore'
import { GetInvolved } from './GetInvolved'

const club = (id: string, name: string, interests: string[], summary = ''): CatalogClub => ({
  id,
  name,
  summary,
  engageUrl: `https://ninerengage.charlotte.edu/organization/${id}`,
  logoUrl: '',
  categories: [],
  interests,
})

const CLUBS = [
  club('1', 'Student Investment Club', ['Business & Finance'], 'Manage a real portfolio.'),
  club('2', 'Cybersecurity Club', ['Computer Science & Tech']),
  club('3', 'FinTech Society', ['Business & Finance', 'Computer Science & Tech']),
  club('4', 'Chess Club', ['Gaming & Hobbies']),
]

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let clubsReply: () => Response
beforeEach(() => {
  localStorage.clear()
  clearCatalogCache()
  clearClubCache()
  finishOnboardingForTest()
  clubsReply = () => json(200, { clubs: CLUBS, fetchedAt: '2026-12-08T12:00:00.000Z' })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/clubs' ? clubsReply() : json(404, { error: 'Not found' }))))
})
afterEach(() => vi.unstubAllGlobals())

const saved = () => JSON.parse(localStorage.getItem(STORE_KEY)!)

describe('Get Involved', () => {
  it('shows clubs that match the interests the student picks, best matches first', async () => {
    const user = userEvent.setup()
    renderWithStore(<GetInvolved />)
    const interests = screen.getByRole('region', { name: 'Clubs that interest you' })
    expect(within(interests).getByText('Choose one or more interests above to see matching clubs.')).toBeInTheDocument()

    await user.click(within(interests).getByRole('button', { name: 'Business & Finance' }))
    await user.click(within(interests).getByRole('button', { name: /Computer Science & Tech/ }))
    expect(within(interests).getByRole('button', { name: /Business & Finance/ })).toHaveAttribute('aria-pressed', 'true')

    const names = within(interests).getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent).filter(Boolean)
    // FinTech Society matches both interests, so it comes first. Chess Club matches neither.
    expect(names).toEqual(['FinTech Society', 'Cybersecurity Club', 'Student Investment Club'])
    expect(saved().clubInterests).toEqual(['Business & Finance', 'Computer Science & Tech'])
  })

  it('joins and leaves a real club, saved in the store', async () => {
    const user = userEvent.setup()
    renderWithStore(<GetInvolved />)
    const browse = screen.getByRole('region', { name: 'Browse all clubs' })
    expect(await within(browse).findByText('4 of 4 clubs')).toBeInTheDocument()

    await user.type(within(browse).getByRole('searchbox', { name: 'Search clubs' }), 'portfolio')
    expect(within(browse).getByText('1 of 4 clubs')).toBeInTheDocument()
    await user.click(within(browse).getByRole('button', { name: 'Join Student Investment Club' }))

    const yours = screen.getByRole('region', { name: 'Your clubs' })
    expect(within(yours).getByText('Student Investment Club')).toBeInTheDocument()
    expect(within(yours).getByRole('link', { name: /NinerEngage/ })).toHaveAttribute('href', 'https://ninerengage.charlotte.edu/organization/1')
    expect(saved().involvement).toEqual([expect.objectContaining({ id: 'engage-1', name: 'Student Investment Club', joined: true })])

    await user.click(within(yours).getByRole('button', { name: 'Leave Student Investment Club' }))
    expect(within(yours).getByText(/haven't joined any clubs yet/)).toBeInTheDocument()
    expect(saved().involvement).toEqual([])
  })

  it('still loads data saved before club interests existed', async () => {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      usingSampleData: false, degree: { completedCourses: [] }, coursePlan: [], events: [],
      skills: { has: [], target: [] }, involvement: [],
    }))
    renderWithStore(<GetInvolved />)
    expect(await screen.findByText('4 of 4 clubs')).toBeInTheDocument()
    expect(saved().clubInterests).toEqual([])
  })

  it('shows a friendly message and a retry button when NinerEngage is down', async () => {
    const user = userEvent.setup()
    clubsReply = () => json(503, { error: { code: 'upstream', message: "We couldn't load the club list from NinerEngage right now. Please try again later." } })
    renderWithStore(<GetInvolved />)
    const browse = screen.getByRole('region', { name: 'Browse all clubs' })
    expect(await within(browse).findByText(/couldn't load the club list/)).toBeInTheDocument()

    clubsReply = () => json(200, { clubs: CLUBS, fetchedAt: '2026-12-08T12:00:00.000Z' })
    await user.click(within(browse).getByRole('button', { name: 'Try again' }))
    expect(await within(browse).findByText('4 of 4 clubs')).toBeInTheDocument()
  })
})
