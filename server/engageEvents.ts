/**
 * Student organization events from NinerEngage's public event search (no key needed):
 *   GET https://ninerengage.charlotte.edu/api/discovery/event/search
 *       ?endsAfter=<ISO>&orderByField=endsOn&orderByDirection=ascending&status=Approved&take=100&skip=0&query=
 * The total is in "@odata.count"; we page with skip until we have them all (at most MAX_EVENTS).
 */
import { ENGAGE_THEME_LABELS, engageCategories, type CampusEventItem } from '../shared/events'
import { ApiError, errorFromUpstreamStatus, fetchWithTimeout } from './errors'
import { shorten, toPlainText } from './ninerEngage'

const BASE = 'https://ninerengage.charlotte.edu'
const SEARCH_URL = `${BASE}/api/discovery/event/search`
const IMAGE_URL = 'https://se-images.campuslabs.com/clink/images/'
export const ENGAGE_PAGE_SIZE = 100
export const MAX_EVENTS = 300
export const DESCRIPTION_MAX = 300

/** The parts of NinerEngage's reply that we use. */
export interface EngageEventRaw {
  id: string | number
  name?: string | null
  description?: string | null
  location?: string | null
  startsOn?: string | null
  endsOn?: string | null
  organizationId?: string | number | null
  organizationName?: string | null
  organizationProfilePicture?: string | null
  imagePath?: string | null
  theme?: string | null
  categoryNames?: string[] | null
  benefitNames?: string[] | null
  rsvpTotal?: number | null
  visibility?: string | null
}

interface EngageEventSearchRaw {
  '@odata.count'?: number
  value?: EngageEventRaw[]
}

export function normalizeEngageEvent(raw: EngageEventRaw): CampusEventItem {
  const title = (raw.name ?? '').trim()
  const theme = raw.theme ?? ''
  const image = raw.imagePath || raw.organizationProfilePicture
  return {
    id: `engage-${raw.id}`,
    source: 'engage',
    title,
    description: shorten(toPlainText(raw.description ?? ''), DESCRIPTION_MAX),
    location: (raw.location ?? '').trim(),
    startsOn: raw.startsOn ?? '',
    endsOn: raw.endsOn ?? '',
    allDay: false,
    hostName: (raw.organizationName ?? '').trim(),
    hostId: raw.organizationId != null ? String(raw.organizationId) : '',
    theme: ENGAGE_THEME_LABELS[theme] ?? theme,
    categories: engageCategories(theme, raw.categoryNames ?? [], title),
    perks: (raw.benefitNames ?? []).filter(Boolean),
    imageUrl: image ? `${IMAGE_URL}${encodeURIComponent(image)}?preset=med-w` : '',
    engageUrl: `${BASE}/event/${encodeURIComponent(String(raw.id))}`,
    campusUrl: '',
    rsvpCount: typeof raw.rsvpTotal === 'number' ? raw.rsvpTotal : null,
    experience: 'inperson',
    streamUrl: '',
  }
}

/** Upcoming public, approved events, soonest first. Throws ApiError if NinerEngage can't be reached. */
export async function fetchEngageEvents(fetchImpl: typeof fetch, now: Date): Promise<CampusEventItem[]> {
  const raw: EngageEventRaw[] = []
  let total = Infinity
  for (let skip = 0; skip < Math.min(total, MAX_EVENTS); skip += ENGAGE_PAGE_SIZE) {
    const url = new URL(SEARCH_URL)
    url.searchParams.set('endsAfter', now.toISOString())
    url.searchParams.set('orderByField', 'endsOn')
    url.searchParams.set('orderByDirection', 'ascending')
    url.searchParams.set('status', 'Approved')
    url.searchParams.set('take', String(ENGAGE_PAGE_SIZE))
    url.searchParams.set('skip', String(skip))
    url.searchParams.set('query', '')
    const res = await fetchWithTimeout(fetchImpl, 'NinerEngage', url.toString(), { headers: { Accept: 'application/json' } }, 15000)
    if (!res.ok) throw errorFromUpstreamStatus('NinerEngage', res.status)
    let body: EngageEventSearchRaw
    try {
      body = (await res.json()) as EngageEventSearchRaw
    } catch {
      throw new ApiError('upstream', 'NinerEngage sent a reply we could not read.')
    }
    const items = Array.isArray(body.value) ? body.value : []
    raw.push(...items)
    if (typeof body['@odata.count'] === 'number') total = body['@odata.count']
    if (items.length < ENGAGE_PAGE_SIZE) break
  }
  return raw
    .filter((e) => e.visibility === 'Public' && e.name && e.startsOn)
    .slice(0, MAX_EVENTS)
    .map(normalizeEngageEvent)
}
