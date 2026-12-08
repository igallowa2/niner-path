/** Campus events from our API (GET /api/events: NinerEngage + Campus Events, merged by the server). */
import type { EventsResponse } from '../../shared/events'

const SERVER_DOWN = "Can't reach the Niner Path server. Make sure it's running (npm run server) and try again."

export async function loadEvents(): Promise<EventsResponse> {
  let res: Response
  try {
    res = await fetch('/api/events', { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error(SERVER_DOWN)
  }
  const body: unknown = await res.json().catch(() => undefined)
  if (res.ok && body && Array.isArray((body as EventsResponse).events)) return body as EventsResponse
  const message = (body as { error?: { message?: unknown } } | undefined)?.error?.message
  throw new Error(typeof message === 'string' ? message : body === undefined ? SERVER_DOWN : `The server returned an error (${res.status}).`)
}
