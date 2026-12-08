/**
 * A small per-client rate limiter (fixed window, in memory).
 *
 * Why: /api/jobs and /api/careers spend our free Adzuna and O*NET quotas. Without a limit,
 * one client (a script, or a stuck browser tab) could use up the whole quota and break
 * Find Jobs / Explore Careers for everyone. See docs/security-analysis.md, concern S2.
 *
 * Limits reset when the server restarts, which is fine for a single development server.
 */
import type { NextFunction, Request, Response } from 'express'
import type { ApiErrorBody } from '../shared/api'

export interface RateLimitOptions {
  /** Most requests one client may make per window. */
  max: number
  /** Window length in milliseconds. */
  windowMs: number
  /** Swappable clock so tests don't have to wait. */
  now?: () => number
  /** The message sent with a 429 reply. Defaults to the search message. */
  message?: (retryAfterSeconds: number) => string
}

const searchMessage = (seconds: number) => `Too many searches. Please wait ${seconds} seconds and try again.`

export function rateLimit({ max, windowMs, now = Date.now, message = searchMessage }: RateLimitOptions) {
  const hits = new Map<string, { count: number; resetAt: number }>()

  return (req: Request, res: Response, next: NextFunction) => {
    const time = now()
    const client = req.ip ?? 'unknown'

    let entry = hits.get(client)
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs }
      hits.set(client, entry)
    }
    entry.count += 1

    // Forget expired clients so the map can't grow forever.
    if (hits.size > 1000) {
      for (const [key, value] of hits) if (value.resetAt <= time) hits.delete(key)
    }

    res.set('RateLimit-Limit', String(max))
    res.set('RateLimit-Remaining', String(Math.max(0, max - entry.count)))

    if (entry.count > max) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - time) / 1000)
      res.set('Retry-After', String(retryAfterSeconds))
      res.status(429).json({
        error: { code: 'rate_limited', message: message(retryAfterSeconds) },
      } satisfies ApiErrorBody)
      return
    }
    next()
  }
}
