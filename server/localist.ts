/**
 * University events from UNC Charlotte Campus Events, a Localist site (public, no key):
 *   GET https://campusevents.charlotte.edu/api/2/events?days=30&pp=100&page=1
 * Paging info is in `page`; we keep going while next_page is set (at most MAX_PAGES).
 * A recurring event lists several event_instances; each one inside the window becomes its own event.
 */
import { localistCategories, type CampusEventItem } from '../shared/events'
import { DESCRIPTION_MAX } from './engageEvents'
import { ApiError, errorFromUpstreamStatus, fetchWithTimeout } from './errors'
import { shorten, toPlainText } from './ninerEngage'

const EVENTS_URL = 'https://campusevents.charlotte.edu/api/2/events'
export const LOCALIST_DAYS = 30
export const LOCALIST_PAGE_SIZE = 100
export const MAX_PAGES = 5

interface Named { name?: string | null }

export interface LocalistInstanceRaw {
  event_instance: { id?: number | string | null; start: string; end?: string | null; all_day?: boolean | null }
}

export interface LocalistEventRaw {
  id: number | string
  title?: string | null
  description_text?: string | null
  location_name?: string | null
  room_number?: string | null
  address?: string | null
  experience?: string | null
  stream_url?: string | null
  free?: boolean | null
  ticket_cost?: string | null
  has_register?: boolean | null
  tags?: string[] | null
  localist_url?: string | null
  photo_url?: string | null
  departments?: Named[] | null
  filters?: {
    event_types?: Named[] | null
    event_target_audience?: Named[] | null
    departments?: Named[] | null
  } | null
  event_instances?: LocalistInstanceRaw[] | null
}

interface LocalistPageRaw {
  events?: { event: LocalistEventRaw }[]
  page?: { current?: number; total?: number; next_page?: number | null }
}

/** Audiences that aren't current students. An event for only these is left out. */
const NOT_FOR_STUDENTS = new Set(['Faculty Only', 'Staff Only', 'Faculty & Staff', 'Prospective Students', 'Alumni'])

const names = (list?: Named[] | null) => (list ?? []).map((x) => (x.name ?? '').trim()).filter(Boolean)

/** false when every listed audience is faculty, staff, prospective students, or alumni. */
export function isForStudents(event: LocalistEventRaw): boolean {
  const audiences = names(event.filters?.event_target_audience)
  return audiences.length === 0 || audiences.some((a) => !NOT_FOR_STUDENTS.has(a))
}

function experienceOf(value?: string | null): CampusEventItem['experience'] {
  return value === 'virtual' || value === 'hybrid' ? value : 'inperson'
}

/**
 * One app event per instance that hasn't ended and starts before `windowEnd`.
 * Returns [] for events that aren't for students.
 */
export function eventsFromLocalist(event: LocalistEventRaw, now: Date, windowEnd: Date): CampusEventItem[] {
  if (!event.title || !isForStudents(event)) return []
  const title = event.title.trim()
  const eventTypes = names(event.filters?.event_types)
  const departments = names(event.departments).length ? names(event.departments) : names(event.filters?.departments)
  const location = [event.location_name?.trim(), event.room_number?.trim()].filter(Boolean).join(' ')
  const experience = experienceOf(event.experience)
  const base = {
    source: 'campus' as const,
    title,
    description: shorten(toPlainText(event.description_text ?? ''), DESCRIPTION_MAX),
    location: location || (experience === 'virtual' ? 'Online' : (event.address ?? '').trim()),
    hostName: departments[0] ?? '',
    hostId: '',
    theme: eventTypes.find((t) => t !== 'Public' && t !== 'Virtual') ?? '',
    categories: localistCategories(eventTypes, event.tags ?? [], title),
    perks: event.free ? ['Free'] : [],
    imageUrl: event.photo_url ?? '',
    engageUrl: '',
    campusUrl: event.localist_url ?? '',
    rsvpCount: null,
    experience,
    streamUrl: experience === 'inperson' ? '' : (event.stream_url ?? ''),
  }

  const seen = new Set<string>()
  return (event.event_instances ?? []).flatMap(({ event_instance: inst }) => {
    const start = new Date(inst.start)
    const end = inst.end ? new Date(inst.end) : null
    if (Number.isNaN(start.getTime())) return []
    if ((end ?? start).getTime() < now.getTime() || start.getTime() > windowEnd.getTime()) return []
    const id = `campus-${inst.id ?? `${event.id}-${inst.start}`}`
    if (seen.has(id)) return []
    seen.add(id)
    return [{ ...base, id, startsOn: inst.start, endsOn: inst.end ?? '', allDay: !!inst.all_day }]
  })
}

/** Events in the next LOCALIST_DAYS days. Throws ApiError if Campus Events can't be reached. */
export async function fetchLocalistEvents(fetchImpl: typeof fetch, now: Date): Promise<CampusEventItem[]> {
  const windowEnd = new Date(now.getTime() + LOCALIST_DAYS * 24 * 60 * 60 * 1000)
  const events: CampusEventItem[] = []
  const seen = new Set<string>()
  let page: number | null | undefined = 1
  for (let n = 0; page && n < MAX_PAGES; n++) {
    const url = `${EVENTS_URL}?days=${LOCALIST_DAYS}&pp=${LOCALIST_PAGE_SIZE}&page=${page}`
    const res = await fetchWithTimeout(fetchImpl, 'Campus Events', url, { headers: { Accept: 'application/json' } }, 15000)
    if (!res.ok) throw errorFromUpstreamStatus('Campus Events', res.status)
    let body: LocalistPageRaw
    try {
      body = (await res.json()) as LocalistPageRaw
    } catch {
      throw new ApiError('upstream', 'Campus Events sent a reply we could not read.')
    }
    for (const { event } of body.events ?? []) {
      for (const item of eventsFromLocalist(event, now, windowEnd)) {
        if (!seen.has(item.id)) {
          seen.add(item.id)
          events.push(item)
        }
      }
    }
    page = body.page?.next_page
  }
  return events
}
