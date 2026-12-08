// @vitest-environment node
// Tests signup, login, logout, and that each user only sees their own applications (issue #27).
// Runs a real server against your local database (run `npm run db:migrate` first).
// Every account created here uses an @example.test email and is deleted afterwards.
import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp, type AppConfig } from './app'
import { LOGIN_FAILED_MESSAGE, SESSION_COOKIE } from './auth'
import { prisma } from './db'

const run = randomUUID().slice(0, 8)
const email = (name: string) => `test-auth-${name}-${run}@example.test`
const PASSWORD = 'correct horse battery'

const servers: Server[] = []
const createdEmails: string[] = []

/** Starts a test server and returns a small client that remembers its login cookie, like a browser. */
async function start(config: AppConfig = {}) {
  const server = createApp({ authRateLimit: { max: 1000, windowMs: 60_000 }, ...config }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  servers.push(server)
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  return function client() {
    let cookie = ''
    return async function call(method: string, path: string, body?: unknown) {
      const res = await fetch(base + path, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) cookie = setCookie.split(';')[0].endsWith('=') ? '' : setCookie.split(';')[0]
      const text = await res.text()
      return { status: res.status, body: text ? JSON.parse(text) : undefined, setCookie }
    }
  }
}

async function signUp(call: Awaited<ReturnType<Awaited<ReturnType<typeof start>>>>, name: string) {
  createdEmails.push(email(name))
  return call('POST', '/api/auth/signup', { email: email(name), password: PASSWORD })
}

const job = { company: 'Acme', role: 'Analyst', status: 'Applied', jobType: 'Internship' }

let newClient: Awaited<ReturnType<typeof start>>

beforeAll(async () => {
  newClient = await start()
})

afterAll(async () => {
  await Promise.all(servers.map((s) => new Promise((r) => s.close(r))))
  await prisma.user.deleteMany({ where: { email: { in: createdEmails } } }) // also deletes their applications and sessions
  await prisma.$disconnect()
})

describe('signup', () => {
  it('creates an account, logs in with an httpOnly cookie, and stores only a password hash', async () => {
    const call = newClient()
    const res = await signUp(call, 'signup')

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ id: expect.any(String), email: email('signup') })
    expect(res.setCookie).toMatch(new RegExp(`^${SESSION_COOKIE}=`))
    expect(res.setCookie).toMatch(/HttpOnly/i)
    expect(res.setCookie).toMatch(/SameSite=Lax/i)

    const row = await prisma.user.findUnique({ where: { email: email('signup') } })
    expect(row?.passwordHash).toMatch(/^\$2[aby]\$12\$/) // bcrypt, cost 12
    expect(row?.passwordHash).not.toContain(PASSWORD)

    expect((await call('GET', '/api/auth/me')).body).toEqual(res.body)
  })

  it('stores the email trimmed and lowercase, and rejects the same email again (409)', async () => {
    await signUp(newClient(), 'dupe')
    const again = await newClient()('POST', '/api/auth/signup', { email: `  ${email('dupe').toUpperCase()} `, password: PASSWORD })
    expect(again.status).toBe(409)
    expect(again.body.error).toMatch(/already exists/)
  })

  it('rejects a bad email or a short password (400) without creating an account', async () => {
    const call = newClient()
    expect((await call('POST', '/api/auth/signup', { email: 'not-an-email', password: PASSWORD })).status).toBe(400)
    const short = await call('POST', '/api/auth/signup', { email: email('short'), password: 'short' })
    expect(short.status).toBe(400)
    expect(short.body.error).toMatch(/at least 8 characters/)
    expect(await prisma.user.findUnique({ where: { email: email('short') } })).toBeNull()
  })
})

describe('login and logout', () => {
  it('logs in with the right password and gives one general message for a wrong password or email', async () => {
    await signUp(newClient(), 'login')

    const ok = await newClient()('POST', '/api/auth/login', { email: email('login'), password: PASSWORD })
    expect(ok.status).toBe(200)
    expect(ok.setCookie).toMatch(/HttpOnly/i)

    const wrongPassword = await newClient()('POST', '/api/auth/login', { email: email('login'), password: 'wrong password' })
    const wrongEmail = await newClient()('POST', '/api/auth/login', { email: email('nobody'), password: PASSWORD })
    expect(wrongPassword.status).toBe(401)
    expect(wrongEmail.status).toBe(401)
    expect(wrongPassword.body.error).toBe(LOGIN_FAILED_MESSAGE)
    expect(wrongEmail.body.error).toBe(LOGIN_FAILED_MESSAGE)
    expect(wrongPassword.setCookie).toBeNull()
  })

  it('stores only a hash of the session token', async () => {
    const call = newClient()
    const res = await signUp(call, 'token')
    const token = res.setCookie!.split(';')[0].split('=')[1]
    const sessions = await prisma.session.findMany({ where: { user: { email: email('token') } } })
    expect(sessions).toHaveLength(1)
    expect(sessions[0].id).not.toBe(token)
  })

  it('logs out: the session ends and the cookie is cleared', async () => {
    const call = newClient()
    await signUp(call, 'logout')
    expect((await call('GET', '/api/auth/me')).status).toBe(200)

    const out = await call('POST', '/api/auth/logout')
    expect(out.status).toBe(204)
    expect(out.setCookie).toMatch(new RegExp(`^${SESSION_COOKIE}=;`))
    expect((await call('GET', '/api/auth/me')).status).toBe(401)
    expect(await prisma.session.count({ where: { user: { email: email('logout') } } })).toBe(0)
  })

  it('limits login attempts (429)', async () => {
    const limited = await start({ authRateLimit: { max: 2, windowMs: 60_000 } })
    const call = limited()
    const attempt = () => call('POST', '/api/auth/login', { email: email('nobody'), password: 'guess' })
    expect((await attempt()).status).toBe(401)
    expect((await attempt()).status).toBe(401)
    const third = await attempt()
    expect(third.status).toBe(429)
    expect(third.body.error.message).toMatch(/Too many login attempts/)
  })
})

describe('applications belong to one user', () => {
  it('needs a login', async () => {
    const res = await newClient()('GET', '/api/applications')
    expect(res.status).toBe(401)
    expect(res.body.error).toMatch(/log in/i)
  })

  it("doesn't let one user see, change, or delete another user's application", async () => {
    const alice = newClient()
    const bob = newClient()
    await signUp(alice, 'alice')
    await signUp(bob, 'bob')

    const created = await alice('POST', '/api/applications', job)
    expect(created.status).toBe(201)
    const id = created.body.id

    // Bob doesn't see it...
    const bobsList = await bob('GET', '/api/applications')
    expect(bobsList.status).toBe(200)
    expect(bobsList.body).toEqual([])

    // ...and gets the same 404 as for an id that doesn't exist.
    const patch = await bob('PATCH', `/api/applications/${id}/status`, { status: 'Rejected' })
    const del = await bob('DELETE', `/api/applications/${id}`)
    const missing = await bob('DELETE', '/api/applications/does-not-exist')
    expect(patch.status).toBe(404)
    expect(del.status).toBe(404)
    expect(missing.status).toBe(404)

    // Alice's application is untouched.
    const alicesList = await alice('GET', '/api/applications')
    expect(alicesList.body).toHaveLength(1)
    expect(alicesList.body[0]).toMatchObject({ id, status: 'Applied' })
  })

  it('lets the owner update and delete their own application', async () => {
    const call = newClient()
    await signUp(call, 'owner')
    const { body: app } = await call('POST', '/api/applications', job)

    expect((await call('PATCH', `/api/applications/${app.id}/status`, { status: 'Interviewing' })).body.status).toBe('Interviewing')
    expect((await call('DELETE', `/api/applications/${app.id}`)).status).toBe(204)
    expect((await call('GET', '/api/applications')).body).toEqual([])
  })
})
