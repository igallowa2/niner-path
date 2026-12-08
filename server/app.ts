/**
 * Our API server. The React app calls these routes, never Adzuna, O*NET, or the database directly:
 *   GET    /api/applications                  -> Application[] (newest first)
 *   POST   /api/applications                  -> 201 Application, or 400 { errors: {field: message} }
 *   PATCH  /api/applications/:id/status       -> Application, or 400 / 404 { error }
 *   DELETE /api/applications/:id              -> 204, or 404 { error }
 *   GET    /api/profile                       -> ProfileData (every section and skill)
 *   GET    /api/profile/skills                -> ProfileSkill[]
 *   POST   /api/profile/skills                -> 201 ProfileSkill[] (only the new ones), or 400 { errors }
 *   DELETE /api/profile/skills/:id            -> 204, or 404 { error }
 *   GET    /api/profile/:section              -> items (experience, education, certifications, projects, organizations)
 *   POST   /api/profile/:section              -> 201 item, or 400 { errors: {field: message} }
 *   PUT    /api/profile/:section/:id          -> item, or 400 / 404
 *   DELETE /api/profile/:section/:id          -> 204, or 404 { error }
 *   GET    /api/jobs?what=...&where=...&page=1 -> JobSearchResponse
 *   GET    /api/careers?keyword=...           -> CareerSearchResponse
 *   GET    /api/colleges, /api/programs[?college&type&search], /api/programs/:id
 *   GET    /api/courses[?prefix=ECON], /api/courses/:code   -> course catalog (read-only)
 *   GET    /api/clubs                         -> ClubsResponse (UNC Charlotte clubs from NinerEngage, cached 24h)
 *   GET    /api/events                        -> EventsResponse (NinerEngage + Campus Events, cached 30 min each)
 *   GET    /api/health                        -> which services are configured (no secrets)
 *
 * Express 5 passes errors from async handlers to the error handler at the bottom.
 */
import express, { type NextFunction, type Request, type Response } from 'express'
import type { ApiErrorBody, CareerSearchResponse, JobSearchResponse } from '../shared/api'
import type { ClubsResponse } from '../shared/clubs'
import type { CampusEventItem, EventSource, EventsResponse, SourceStatus } from '../shared/events'
import { fetchEngageEvents } from './engageEvents'
import { mergeEvents } from './eventsMerge'
import { fetchLocalistEvents } from './localist'
import { searchAdzuna } from './adzuna'
import {
  createApplication,
  deleteApplication,
  listApplications,
  NotFoundError,
  toApplicationInput,
  updateApplicationStatus,
  ValidationError,
} from './applicationRepository'
import { CatalogNotFoundError, getCourse, getProgram, listColleges, listCourses, listPrograms } from './catalogRepository'
import { TtlCache } from './cache'
import {
  addSkills,
  createItem,
  deleteItem,
  deleteSkill,
  getProfileData,
  listSection,
  listSkills,
  ProfileNotFoundError,
  ProfileValidationError,
  updateItem,
} from './profileRepository'
import { ApiError, isConfigured } from './errors'
import { fetchAllClubs } from './ninerEngage'
import { searchOnet } from './onet'
import { rateLimit, type RateLimitOptions } from './rateLimit'

export interface AppConfig {
  adzunaAppId?: string
  adzunaAppKey?: string
  adzunaCountry?: string
  onetApiKey?: string
  /** Swappable so tests can fake Adzuna / O*NET without real calls. */
  fetchImpl?: typeof fetch
  /** Swappable clock so tests can check cache expiry. */
  now?: () => number
  /** Per-client limit for the routes that spend Adzuna / O*NET quota. */
  searchRateLimit?: Pick<RateLimitOptions, 'max' | 'windowMs'>
}

export const MAX_QUERY_LENGTH = 100
const MAX_PAGE = 50
const JOBS_TTL_MS = 10 * 60 * 1000 // 10 minutes: listings change often
const CAREERS_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours: O*NET updates quarterly
const CLUBS_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours: the club list changes slowly
const EVENTS_TTL_MS = 30 * 60 * 1000 // 30 minutes: events get added and changed during the day
export const EVENTS_DOWN_MESSAGE = "We couldn't load campus events right now. Please try again later."
export const CLUBS_DOWN_MESSAGE = "We couldn't load the club list from NinerEngage right now. Please try again later."
// 30 searches per minute per client: plenty for a person, stops a script from draining our quota.
const SEARCH_RATE_LIMIT = { max: 30, windowMs: 60 * 1000 }

/** Reads a text query parameter, trimmed. Throws bad_request if required and missing, or too long. */
function readText(req: Request, name: string, label: string, required: boolean): string {
  const raw = req.query[name]
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (required && !value) throw new ApiError('bad_request', `Please enter ${label}.`)
  if (value.length > MAX_QUERY_LENGTH) {
    throw new ApiError('bad_request', `${label[0].toUpperCase()}${label.slice(1)} must be ${MAX_QUERY_LENGTH} characters or fewer.`)
  }
  return value
}

function readPage(req: Request): number {
  const page = Number(req.query.page ?? 1)
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    throw new ApiError('bad_request', `Page must be a whole number from 1 to ${MAX_PAGE}.`)
  }
  return page
}

export function createApp(config: AppConfig = {}) {
  const fetchImpl = config.fetchImpl ?? fetch
  const jobsCache = new TtlCache<JobSearchResponse>(JOBS_TTL_MS, 200, config.now)
  const careersCache = new TtlCache<CareerSearchResponse>(CAREERS_TTL_MS, 200, config.now)
  const clubsCache = new TtlCache<ClubsResponse>(CLUBS_TTL_MS, 1, config.now)
  // The last list we got, kept even after the cache expires, in case NinerEngage is down later.
  let lastClubs: ClubsResponse | null = null
  // If several people open Get Involved at once, they share one trip to NinerEngage.
  let clubsRequest: Promise<ClubsResponse> | null = null

  const app = express()
  app.disable('x-powered-by')
  app.use(express.json())

  // Security (docs/security-analysis.md, S2): limit how fast one client can spend our API quotas.
  const searchLimiter = rateLimit({ ...SEARCH_RATE_LIMIT, ...config.searchRateLimit, now: config.now })
  app.use(['/api/jobs', '/api/careers'], searchLimiter)

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      adzunaConfigured: isConfigured(config.adzunaAppId) && isConfigured(config.adzunaAppKey),
      onetConfigured: isConfigured(config.onetApiKey),
    })
  })

  // ---- Job applications (database) ----

  app.get('/api/applications', async (_req, res) => {
    res.json(await listApplications())
  })

  app.post('/api/applications', async (req, res) => {
    const created = await createApplication(toApplicationInput(req.body))
    res.status(201).json(created)
  })

  app.patch('/api/applications/:id/status', async (req, res) => {
    res.json(await updateApplicationStatus(req.params.id, req.body?.status))
  })

  // 204 No Content = deleted. 404 if the id does not exist.
  app.delete('/api/applications/:id', async (req, res) => {
    await deleteApplication(req.params.id)
    res.status(204).end()
  })

  // ---- My Profile (database) ----

  app.get('/api/profile', async (_req, res) => {
    res.json(await getProfileData())
  })

  // Skills come first so "skills" isn't read as a section name below.
  app.get('/api/profile/skills', async (_req, res) => {
    res.json(await listSkills())
  })

  app.post('/api/profile/skills', async (req, res) => {
    res.status(201).json(await addSkills(req.body))
  })

  app.delete('/api/profile/skills/:id', async (req, res) => {
    await deleteSkill(req.params.id)
    res.status(204).end()
  })

  app.get('/api/profile/:section', async (req, res) => {
    res.json(await listSection(req.params.section))
  })

  app.post('/api/profile/:section', async (req, res) => {
    res.status(201).json(await createItem(req.params.section, req.body))
  })

  app.put('/api/profile/:section/:id', async (req, res) => {
    res.json(await updateItem(req.params.section, req.params.id, req.body))
  })

  app.delete('/api/profile/:section/:id', async (req, res) => {
    await deleteItem(req.params.section, req.params.id)
    res.status(204).end()
  })

  // ---- Course catalog (read-only) ----

  app.get('/api/colleges', async (_req, res) => {
    res.json(await listColleges())
  })

  // Optional filters: /api/programs?college=CCI&type=Major&search=computer
  app.get('/api/programs', async (req, res) => {
    const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
    res.json(await listPrograms({ college: text(req.query.college), type: text(req.query.type), search: text(req.query.search) }))
  })

  app.get('/api/programs/:id', async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return void res.status(400).json({ error: 'Program id must be a number.' })
    res.json(await getProgram(id))
  })

  // All courses, or one subject: /api/courses?prefix=ECON
  app.get('/api/courses', async (req, res) => {
    const prefix = typeof req.query.prefix === 'string' && req.query.prefix.trim() ? req.query.prefix.trim() : undefined
    res.json(await listCourses(prefix))
  })

  app.get('/api/courses/:code', async (req, res) => {
    res.json(await getCourse(req.params.code))
  })

  // ---- Find Jobs (Adzuna) ----

  app.get('/api/jobs', async (req, res) => {
    const what = readText(req, 'what', 'a job title or keyword', true)
    const where = readText(req, 'where', 'a location', false)
    const page = readPage(req)

    const { adzunaAppId: appId, adzunaAppKey: appKey } = config
    if (!isConfigured(appId) || !isConfigured(appKey)) {
      throw new ApiError('not_configured', 'Adzuna keys are missing from the server .env file.')
    }

    const key = `${what.toLowerCase()}|${where.toLowerCase()}|${page}`
    const cached = jobsCache.get(key)
    if (cached) {
      res.set('X-Cache', 'HIT').json(cached)
      return
    }
    const result = await searchAdzuna(
      { what, where, page },
      { appId, appKey, country: config.adzunaCountry || 'us', fetchImpl },
    )
    jobsCache.set(key, result)
    res.set('X-Cache', 'MISS').json(result)
  })

  // ---- Explore Careers (O*NET) ----

  app.get('/api/careers', async (req, res) => {
    const keyword = readText(req, 'keyword', 'a major, interest, or keyword', true)

    const apiKey = config.onetApiKey
    if (!isConfigured(apiKey)) {
      throw new ApiError('not_configured', 'The O*NET key is missing from the server .env file.')
    }

    const key = keyword.toLowerCase()
    const cached = careersCache.get(key)
    if (cached) {
      res.set('X-Cache', 'HIT').json(cached)
      return
    }
    const result = await searchOnet(keyword, { apiKey, fetchImpl })
    careersCache.set(key, result)
    res.set('X-Cache', 'MISS').json(result)
  })

  // ---- Events (NinerEngage + Campus Events) ----
  // Each site has its own cache and its own "last good list", so one being down doesn't hide the other.
  const eventFetchers: Record<EventSource, (now: Date) => Promise<CampusEventItem[]>> = {
    engage: (now) => fetchEngageEvents(fetchImpl, now),
    campus: (now) => fetchLocalistEvents(fetchImpl, now),
  }
  const eventCaches: Record<EventSource, TtlCache<CampusEventItem[]>> = {
    engage: new TtlCache(EVENTS_TTL_MS, 1, config.now),
    campus: new TtlCache(EVENTS_TTL_MS, 1, config.now),
  }
  const lastEvents: Record<EventSource, CampusEventItem[] | null> = { engage: null, campus: null }
  const eventRequests: Record<EventSource, Promise<CampusEventItem[]> | null> = { engage: null, campus: null }

  async function loadSource(source: EventSource): Promise<{ events: CampusEventItem[]; status: SourceStatus }> {
    const cached = eventCaches[source].get('all')
    if (cached) return { events: cached, status: 'ok' }
    try {
      eventRequests[source] ??= eventFetchers[source](new Date(config.now?.() ?? Date.now()))
      const events = await eventRequests[source]
      eventCaches[source].set('all', events)
      lastEvents[source] = events
      return { events, status: 'ok' }
    } catch {
      const last = lastEvents[source]
      return last ? { events: last, status: 'stale' } : { events: [], status: 'unavailable' }
    } finally {
      eventRequests[source] = null
    }
  }

  app.get('/api/events', async (_req, res) => {
    const [engage, campus] = await Promise.all([loadSource('engage'), loadSource('campus')])
    if (engage.status === 'unavailable' && campus.status === 'unavailable') {
      return void res.status(503).json({ error: { code: 'upstream', message: EVENTS_DOWN_MESSAGE } } satisfies ApiErrorBody)
    }
    // Drop events that ended while they sat in the cache.
    const now = config.now?.() ?? Date.now()
    // No end time listed: assume it runs about 2 hours.
    const notOver = (e: CampusEventItem) => (e.endsOn ? Date.parse(e.endsOn) : Date.parse(e.startsOn) + 2 * 60 * 60 * 1000) >= now
    const body: EventsResponse = {
      events: mergeEvents(engage.events.filter(notOver), campus.events.filter(notOver)),
      sources: { engage: engage.status, campus: campus.status },
    }
    res.json(body)
  })

  // ---- Clubs (NinerEngage) ----

  app.get('/api/clubs', async (_req, res) => {
    const cached = clubsCache.get('all')
    if (cached) return void res.set('X-Cache', 'HIT').json(cached)
    try {
      clubsRequest ??= fetchAllClubs(fetchImpl).then((clubs) => ({ clubs, fetchedAt: new Date(config.now?.() ?? Date.now()).toISOString() }))
      const result = await clubsRequest
      clubsCache.set('all', result)
      lastClubs = result
      res.set('X-Cache', 'MISS').json(result)
    } catch {
      // NinerEngage is down or changed: an older list is better than nothing.
      if (lastClubs) return void res.set('X-Cache', 'STALE').json(lastClubs)
      res.status(503).json({ error: { code: 'upstream', message: CLUBS_DOWN_MESSAGE } } satisfies ApiErrorBody)
    } finally {
      clubsRequest = null
    }
  })

  // Any other /api address
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'bad_request', message: 'Unknown API route.' } } satisfies ApiErrorBody)
  })

  // Turn every error into a JSON reply the React app understands.
  // Application routes reply { error: "message" } or { errors: {...} }; jobs/careers reply ApiErrorBody.
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError || err instanceof ProfileValidationError) return void res.status(400).json({ errors: err.errors })
    if (err instanceof NotFoundError || err instanceof CatalogNotFoundError || err instanceof ProfileNotFoundError) return void res.status(404).json({ error: err.message })
    if (err instanceof SyntaxError) return void res.status(400).json({ error: 'Request body must be valid JSON.' })
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } } satisfies ApiErrorBody)
      return
    }
    // Unexpected bug: log a short note (never the request URL, which could contain keys).
    console.error('Unexpected server error:', err instanceof Error ? err.name : typeof err)
    // The app's own data routes (applications, profile, catalog) reply { error: "message" }.
    if (/^\/api\/(applications|profile|colleges|programs|courses)/.test(req.path)) {
      res.status(500).json({ error: 'Something went wrong on the server.' })
      return
    }
    res.status(500).json({ error: { code: 'upstream', message: 'Something went wrong on our server.' } } satisfies ApiErrorBody)
  })

  return app
}
