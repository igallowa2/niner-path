// @vitest-environment node
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CampusEventItem } from '../shared/events'
import { createApp, EVENTS_DOWN_MESSAGE, type AppConfig } from './app'
import { ENGAGE_PAGE_SIZE, normalizeEngageEvent, type EngageEventRaw } from './engageEvents'
import { mergeEvents, normalizeTitle } from './eventsMerge'
import { eventsFromLocalist, isForStudents, type LocalistEventRaw } from './localist'

// These tests NEVER call the real NinerEngage or Campus Events: `fetchImpl` is a fake.

const NOW = Date.parse('2026-12-08T14:00:00Z') // 9 AM in Charlotte

const engageEvent = (id: number, name: string, extra: Partial<EngageEventRaw> = {}): EngageEventRaw => ({
  id: String(id),
  name,
  description: '<p>Come&nbsp;hang out.</p>',
  location: 'Student Union 200',
  startsOn: '2026-12-09T23:00:00+00:00',
  endsOn: '2026-12-10T01:00:00+00:00',
  organizationId: 111,
  organizationName: 'Student Investment Club',
  imagePath: 'pic.png',
  theme: 'GroupBusiness',
  categoryNames: [],
  benefitNames: ['Free Food'],
  rsvpTotal: 12,
  visibility: 'Public',
  ...extra,
})

const localistEvent = (id: number, title: string, extra: Partial<LocalistEventRaw> = {}): LocalistEventRaw => ({
  id,
  title,
  description_text: 'University event.',
  location_name: 'Cone University Center',
  room_number: '210',
  experience: 'inperson',
  stream_url: null,
  free: true,
  tags: [],
  localist_url: `https://campusevents.charlotte.edu/event/${id}`,
  photo_url: 'https://localist-images.example/photo.jpg',
  departments: [{ name: 'University Career Center' }],
  filters: { event_types: [{ name: 'Professional Development' }], event_target_audience: [{ name: 'Undergraduate Students' }] },
  event_instances: [{ event_instance: { id: id * 10, start: '2026-12-10T12:00:00-05:00', end: '2026-12-10T13:00:00-05:00', all_day: false } }],
  ...extra,
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let server: Server | undefined
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())))

async function start(config: AppConfig) {
  server = createApp({ now: () => NOW, ...config }).listen(0, '127.0.0.1')
  await new Promise((r) => server!.once('listening', r))
  const { port } = server.address() as AddressInfo
  return (path: string) => fetch(`http://127.0.0.1:${port}${path}`)
}

interface FakeSites {
  engage?: EngageEventRaw[] | 'down'
  campus?: LocalistEventRaw[][] | 'down'
}

/** Pretend NinerEngage and Campus Events. Engage pages by skip; Localist pages by page number. */
function fakeSites(sites: FakeSites) {
  return vi.fn(async (input: string) => {
    const url = new URL(input)
    if (url.hostname === 'ninerengage.charlotte.edu') {
      if (sites.engage === 'down') throw new TypeError('fetch failed')
      const all = sites.engage ?? []
      const skip = Number(url.searchParams.get('skip'))
      return json({ '@odata.count': all.length, value: all.slice(skip, skip + ENGAGE_PAGE_SIZE) })
    }
    if (sites.campus === 'down') return json({}, 500)
    const pages = sites.campus ?? [[]]
    const page = Number(url.searchParams.get('page'))
    return json({
      events: (pages[page - 1] ?? []).map((event) => ({ event })),
      page: { current: page, total: pages.length, next_page: page < pages.length ? page + 1 : null },
    })
  })
}

describe('Campus Events (Localist) parser', () => {
  const now = new Date(NOW)
  const windowEnd = new Date(NOW + 30 * 24 * 60 * 60 * 1000)

  it('makes one event per instance inside the window', () => {
    const weekly = localistEvent(5, 'Resume Review Drop-ins', {
      event_instances: [
        { event_instance: { id: 1, start: '2026-12-01T12:00:00-05:00', end: '2026-12-01T13:00:00-05:00' } }, // already over
        { event_instance: { id: 2, start: '2026-12-08T12:00:00-05:00', end: '2026-12-08T13:00:00-05:00' } },
        { event_instance: { id: 3, start: '2026-12-15T12:00:00-05:00', end: '2026-12-15T13:00:00-05:00' } },
        { event_instance: { id: 4, start: '2027-02-15T12:00:00-05:00', end: '2027-02-15T13:00:00-05:00' } }, // past 30 days
      ],
    })
    const events = eventsFromLocalist(weekly, now, windowEnd)
    expect(events.map((e) => e.id)).toEqual(['campus-2', 'campus-3'])
    expect(events[0]).toMatchObject({
      source: 'campus',
      title: 'Resume Review Drop-ins',
      location: 'Cone University Center 210',
      hostName: 'University Career Center',
      theme: 'Professional Development',
      categories: ['Career & Professional'],
      perks: ['Free'],
      campusUrl: 'https://campusevents.charlotte.edu/event/5',
      engageUrl: '',
      startsOn: '2026-12-08T12:00:00-05:00',
    })
  })

  it('drops events only for faculty, staff, prospective students, or alumni', () => {
    const forAudience = (...names: string[]) => localistEvent(1, 'X', { filters: { event_target_audience: names.map((name) => ({ name })) } })
    expect(isForStudents(forAudience('Faculty Only', 'Staff Only'))).toBe(false)
    expect(isForStudents(forAudience('Alumni'))).toBe(false)
    expect(isForStudents(forAudience('Prospective Students', 'Alumni'))).toBe(false)
    expect(isForStudents(forAudience('Faculty Only', 'Undergraduate Students'))).toBe(true)
    expect(isForStudents(forAudience('All'))).toBe(true)
    expect(isForStudents(forAudience())).toBe(true) // no audience listed
    expect(eventsFromLocalist(forAudience('Staff Only'), now, windowEnd)).toEqual([])
  })

  it('marks virtual events and keeps their stream link', () => {
    const [event] = eventsFromLocalist(
      localistEvent(7, 'Online Workshop', { experience: 'virtual', stream_url: 'https://zoom.example/j/1', location_name: '', room_number: null }),
      now,
      windowEnd,
    )
    expect(event).toMatchObject({ experience: 'virtual', streamUrl: 'https://zoom.example/j/1', location: 'Online', categories: ['Career & Professional', 'Learning & Lectures'] })
  })
})

describe('NinerEngage events', () => {
  it('maps themes and perks', () => {
    expect(normalizeEngageEvent(engageEvent(1, 'Stock Pitch Night', { theme: 'ThoughtfulLearning' }))).toMatchObject({
      id: 'engage-1',
      source: 'engage',
      theme: 'Learning',
      categories: ['Learning & Lectures'],
      perks: ['Free Food'],
      hostId: '111',
      description: 'Come hang out.',
      engageUrl: 'https://ninerengage.charlotte.edu/event/1',
      imageUrl: 'https://se-images.campuslabs.com/clink/images/pic.png?preset=med-w',
      rsvpCount: 12,
    })
  })
})

describe('merging both sites', () => {
  const item = (source: 'engage' | 'campus', title: string, startsOn: string, extra: Partial<CampusEventItem> = {}): CampusEventItem => ({
    id: `${source}-${title}-${startsOn}`, source, title, description: '', location: '', startsOn, endsOn: '', allDay: false,
    hostName: '', hostId: '', theme: '', categories: [], perks: [], imageUrl: '',
    engageUrl: source === 'engage' ? 'https://engage/x' : '', campusUrl: source === 'campus' ? 'https://campus/x' : '',
    rsvpCount: null, experience: 'inperson', streamUrl: '', ...extra,
  })

  it('keeps one copy of an event on both sites, preferring NinerEngage but keeping the Campus Events link', () => {
    const merged = mergeEvents(
      [item('engage', 'Fall Career Fair!', '2026-12-10T15:00:00Z', { hostName: 'Career Club' })],
      [
        item('campus', 'fall career  fair', '2026-12-10T10:10:00-05:00', { perks: ['Free'] }), // 10 minutes later: same event
        item('campus', 'Fall Career Fair', '2026-12-10T11:00:00-05:00'), // an hour later: different
      ],
    )
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ source: 'engage', hostName: 'Career Club', engageUrl: 'https://engage/x', campusUrl: 'https://campus/x', perks: ['Free'] })
    expect(merged[1].source).toBe('campus')
    expect(normalizeTitle('  Fall—Career Fair!! ')).toBe('fall career fair')
  })

  it('leaves out "events" that last more than 30 days', () => {
    const merged = mergeEvents(
      [item('engage', 'BECOME A MEMBER!!!', '2024-12-19T04:45:00Z', { endsOn: '2027-05-01T00:00:00Z' }), item('engage', 'Game Night', '2026-12-10T23:00:00Z', { endsOn: '2026-12-11T01:00:00Z' })],
      [item('campus', 'Week-long Exhibit', '2026-12-07T09:00:00-05:00', { endsOn: '2026-12-14T17:00:00-05:00' })],
    )
    expect(merged.map((e) => e.title)).toEqual(['Week-long Exhibit', 'Game Night'])
  })
})

describe('GET /api/events', () => {
  it('returns both sites merged and sorted, with only public events', async () => {
    const fetchImpl = fakeSites({
      engage: [
        engageEvent(1, 'Stock Pitch Night', { startsOn: '2026-12-11T23:00:00+00:00', endsOn: '2026-12-12T01:00:00+00:00' }),
        engageEvent(2, 'Members Only Mixer', { visibility: 'Private' }),
      ],
      campus: [[localistEvent(9, 'Career Prep Workshop')]],
    })
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch })
    const res = await get('/api/events')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.sources).toEqual({ engage: 'ok', campus: 'ok' })
    expect(body.events.map((e: CampusEventItem) => e.title)).toEqual(['Career Prep Workshop', 'Stock Pitch Night'])
  })

  it('pages through both sites', async () => {
    const many = Array.from({ length: ENGAGE_PAGE_SIZE + 5 }, (_, i) => engageEvent(1000 + i, `Event ${i}`))
    const fetchImpl = fakeSites({ engage: many, campus: [[localistEvent(1, 'A')], [localistEvent(2, 'B')]] })
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch })
    const body = await (await get('/api/events')).json()
    expect(body.events).toHaveLength(ENGAGE_PAGE_SIZE + 5 + 2)
    const urls = fetchImpl.mock.calls.map(([u]) => String(u))
    expect(urls.filter((u) => u.includes('ninerengage'))).toHaveLength(2)
    expect(urls.filter((u) => u.includes('campusevents'))).toHaveLength(2)
  })

  it('still shows one site when the other is down', async () => {
    const get = await start({ fetchImpl: fakeSites({ engage: 'down', campus: [[localistEvent(9, 'Career Prep Workshop')]] }) as unknown as typeof fetch })
    const body = await (await get('/api/events')).json()
    expect(body.sources).toEqual({ engage: 'unavailable', campus: 'ok' })
    expect(body.events).toHaveLength(1)
  })

  it('caches each site for 30 minutes and falls back to the last list if one goes down', async () => {
    let clock = NOW
    const sites: FakeSites = { engage: [engageEvent(1, 'Stock Pitch Night')], campus: [[localistEvent(9, 'Career Prep Workshop')]] }
    const fetchImpl = fakeSites(sites)
    const get = await start({ fetchImpl: fetchImpl as unknown as typeof fetch, now: () => clock })
    await get('/api/events')
    await get('/api/events')
    expect(fetchImpl).toHaveBeenCalledTimes(2) // one call per site, then the cache

    clock += 31 * 60 * 1000
    sites.engage = 'down'
    const body = await (await get('/api/events')).json()
    expect(body.sources).toEqual({ engage: 'stale', campus: 'ok' })
    expect(body.events.map((e: CampusEventItem) => e.title)).toContain('Stock Pitch Night')
  })

  it('replies 503 with a friendly message when both sites are down', async () => {
    const get = await start({ fetchImpl: fakeSites({ engage: 'down', campus: 'down' }) as unknown as typeof fetch })
    const res = await get('/api/events')
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: { code: 'upstream', message: EVENTS_DOWN_MESSAGE } })
  })
})
