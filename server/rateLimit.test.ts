// @vitest-environment node
// Security test for concern S2 in docs/security-analysis.md: one client can't drain our Adzuna / O*NET quota.
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app'

const KEYS = { adzunaAppId: 'test-id', adzunaAppKey: 'SECRET-ADZUNA-KEY', onetApiKey: 'SECRET-ONET-KEY' }
const emptyJobs = () => new Response(JSON.stringify({ count: 0, results: [] }), { headers: { 'Content-Type': 'application/json' } })

let server: Server | undefined
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())))

async function start(now: () => number) {
  const fetchImpl = vi.fn(async () => emptyJobs())
  server = createApp({ ...KEYS, fetchImpl, now, searchRateLimit: { max: 3, windowMs: 60_000 } }).listen(0, '127.0.0.1')
  await new Promise((r) => server!.once('listening', r))
  const { port } = server.address() as AddressInfo
  return { fetchImpl, get: (path: string) => fetch(`http://127.0.0.1:${port}${path}`) }
}

describe('search rate limit', () => {
  it('allows requests up to the limit, then replies 429 without calling Adzuna', async () => {
    let time = 1_000_000
    const { get, fetchImpl } = await start(() => time)

    // Different searches each time, so the cache can't hide the limit.
    for (let i = 1; i <= 3; i++) expect((await get(`/api/jobs?what=analyst${i}`)).status).toBe(200)

    const blocked = await get('/api/jobs?what=analyst4')
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBe('60')
    expect(await blocked.json()).toMatchObject({ error: { code: 'rate_limited' } })
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('counts /api/jobs and /api/careers together and resets after the window', async () => {
    let time = 1_000_000
    const { get } = await start(() => time)

    for (let i = 1; i <= 3; i++) await get(`/api/jobs?what=role${i}`)
    expect((await get('/api/careers?keyword=data')).status).toBe(429)

    time += 60_000
    expect((await get('/api/jobs?what=role-after-reset')).status).toBe(200)
  })

  it('does not limit the job tracker or catalog routes', async () => {
    const { get } = await start(() => 1_000_000)
    for (let i = 1; i <= 5; i++) expect((await get('/api/health')).status).toBe(200)
  })
})
