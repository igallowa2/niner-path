/**
 * The UNC Charlotte club list from our API (GET /api/clubs, which gets it from NinerEngage).
 * Fetched once per page load and shared by everything that needs it.
 */
import { useEffect, useState } from 'react'
import type { ClubsResponse } from '../../shared/clubs'

const SERVER_DOWN = "Can't reach the Niner Path server. Make sure it's running (npm run server) and try again."

let request: Promise<ClubsResponse> | null = null

async function loadClubs(): Promise<ClubsResponse> {
  let res: Response
  try {
    res = await fetch('/api/clubs', { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error(SERVER_DOWN)
  }
  const body: unknown = await res.json().catch(() => undefined)
  if (res.ok && body && Array.isArray((body as ClubsResponse).clubs)) return body as ClubsResponse
  const message = (body as { error?: { message?: unknown } } | undefined)?.error?.message
  throw new Error(typeof message === 'string' ? message : body === undefined ? SERVER_DOWN : `The server returned an error (${res.status}).`)
}

/** For tests: forget the cached request. */
export function clearClubCache() {
  request = null
}

export type ClubCatalog =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: ClubsResponse }

export function useClubCatalog() {
  const [catalog, setCatalog] = useState<ClubCatalog>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    request ??= loadClubs().catch((err) => {
      request = null // let "Try again" ask again
      throw err
    })
    request
      .then((data) => { if (!ignore) setCatalog({ status: 'ready', data }) })
      .catch((err) => { if (!ignore) setCatalog({ status: 'error', message: err instanceof Error ? err.message : SERVER_DOWN }) })
    return () => { ignore = true }
  }, [reloadKey])

  return {
    catalog,
    retry() {
      setCatalog({ status: 'loading' })
      setReloadKey((k) => k + 1)
    },
  }
}
