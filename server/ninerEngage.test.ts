// @vitest-environment node
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { interestsFor } from '../shared/clubs'
import { CLUBS_DOWN_MESSAGE, createApp, type AppConfig } from './app'
import { PAGE_SIZE, shorten, toPlainText, type EngageOrgRaw } from './ninerEngage'

// These tests NEVER call the real NinerEngage: `fetchImpl` is a fake.

const org = (id: number, name: string, extra: Partial<EngageOrgRaw> = {}): EngageOrgRaw => ({
  Id: String(id),
  Name: name,
  ShortName: null,
  WebsiteKey: name.toLowerCase().replace(/\W+/g, '-'),
  Summary: '',
  Description: '',
  CategoryNames: [],
  ProfilePicture: null,
  Status: 'Active',
  ...extra,
})

/** 100 filler clubs on page 1 (so the server asks for page 2), then the interesting ones. */
const page1: EngageOrgRaw[] = Array.from({ length: PAGE_SIZE }, (_, i) => org(1000 + i, `Filler Club ${i}`))
const page2: EngageOrgRaw[] = [
  org(1, 'Student Investment Club', {
    WebsiteKey: 'sic',
    Summary: '<p>We manage a <strong>real</strong> portfolio&nbsp;&amp; learn investing.</p>',
    CategoryNames: ['Academic/Pre-Professional', 'Business focus'],
    ProfilePicture: 'logo 1.png',
  }),
  org(2, 'Cybersecurity Club', { Summary: 'Capture the flag and more.', CategoryNames: [] }),
  org(3, 'Old Inactive Club', { Status: 'Inactive' }),
  org(4, 'University Career Center', { CategoryNames: [] }),
  org(5, 'Housing Department Board', { CategoryNames: ['Campus Department'] }),
  org(6, 'Office of Something'),
]

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function fakeEngage() {
  return vi.fn(async (url: string) => {
    const skip = Number(new URL(url).searchParams.get('skip'))
    return json({ '@odata.count': page1.length + page2.length, value: skip === 0 ? page1 : skip === PAGE_SIZE ? page2 : [] })
  })
}

let server: Server | undefined
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())))

async function start(config: AppConfig) {
  server = createApp(config).listen(0, '127.0.0.1')
  await new Promise((r) => server!.once('listening', r))
  const { port } = server.address() as AddressInfo
  return (path: string) => fetch(`http://127.0.0.1:${port}${path}`)
}

describe('GET /api/clubs', () => {
  it('fetches every page and returns active student clubs, trimmed', async () => {
    const fetchImpl = fakeEngage()
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch })
    const res = await get('/api/clubs')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-cache')).toBe('MISS')

    // Page 1 was full, so it asked for page 2, which was short, so it stopped.
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(String(fetchImpl.mock.calls[1][0])).toContain('top=100&skip=100')

    const { clubs } = await res.json()
    const names = clubs.map((c: { name: string }) => c.name)
    expect(names).toContain('Student Investment Club')
    expect(names).toContain('Cybersecurity Club')
    // Inactive, offices, centers, and campus departments are left out.
    for (const skipped of ['Old Inactive Club', 'University Career Center', 'Housing Department Board', 'Office of Something']) {
      expect(names).not.toContain(skipped)
    }
    expect(clubs).toHaveLength(PAGE_SIZE + 2)

    const sic = clubs.find((c: { id: string }) => c.id === '1')
    expect(sic).toEqual({
      id: '1',
      name: 'Student Investment Club',
      summary: 'We manage a real portfolio & learn investing.',
      engageUrl: 'https://ninerengage.charlotte.edu/organization/sic',
      logoUrl: 'https://se-images.campuslabs.com/clink/images/logo%201.png?preset=small-sq',
      categories: ['Academic/Pre-Professional', 'Business focus'],
      interests: ['Business & Finance'],
    })
    expect(clubs.find((c: { id: string }) => c.id === '2').interests).toEqual(['Computer Science & Tech'])
  })

  it('caches the list for 24 hours', async () => {
    let clock = 0
    const fetchImpl = fakeEngage()
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch, now: () => clock })
    await get('/api/clubs')
    const again = await get('/api/clubs')
    expect(again.headers.get('x-cache')).toBe('HIT')
    expect(fetchImpl).toHaveBeenCalledTimes(2) // still only the first two pages

    clock = 24 * 60 * 60 * 1000 + 1
    await get('/api/clubs')
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  it('returns the last list if NinerEngage goes down after the cache expires', async () => {
    let clock = 0
    let down = false
    const working = fakeEngage()
    const fetchImpl = vi.fn(async (url: string) => {
      if (down) throw new TypeError('fetch failed')
      return working(url)
    })
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch, now: () => clock })
    await get('/api/clubs')

    down = true
    clock = 25 * 60 * 60 * 1000
    const res = await get('/api/clubs')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-cache')).toBe('STALE')
    expect((await res.json()).clubs).toHaveLength(PAGE_SIZE + 2)
  })

  it('replies 503 with a friendly message if NinerEngage is down and there is no saved list', async () => {
    const get = await start({ fetchImpl: vi.fn(async () => json({}, 500)) as unknown as typeof fetch })
    const res = await get('/api/clubs')
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: { code: 'upstream', message: CLUBS_DOWN_MESSAGE } })
  })
})

describe('club helpers', () => {
  it('turns HTML into short plain text', () => {
    expect(toPlainText('<p>Hi&nbsp;<b>there</b> &amp; welcome&#33;</p>')).toBe('Hi there & welcome!')
    const long = 'word '.repeat(80).trim()
    const short = shorten(long)
    expect(short.length).toBeLessThanOrEqual(220)
    expect(short.endsWith('…')).toBe(true)
  })

  it('sorts clubs into interest groups from categories first, then name keywords', () => {
    expect(interestsFor('Some Club', ['Sport Club', 'Social'])).toEqual(['Community & Social', 'Sports & Fitness'])
    expect(interestsFor('Actuarial Science Society', [])).toEqual(['Business & Finance', 'Science & Research'])
    expect(interestsFor('AI and Data Club', [])).toEqual(['Computer Science & Tech'])
    // Whole words only: "Haitian" doesn't count as "AI".
    expect(interestsFor('Haitian Student Association', [])).toEqual(['Culture & Identity'])
    expect(interestsFor('Chess Club', ['Interest'])).toEqual(['Gaming & Hobbies'])
    expect(interestsFor('Mystery Group', [])).toEqual([])
  })
})
