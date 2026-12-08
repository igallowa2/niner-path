import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

/**
 * A pretend server for logging in (issue #27). It keeps one account and remembers whether
 * the "browser" is logged in, the way the real httpOnly cookie would.
 */
function fakeAuthServer({ loggedIn = false } = {}) {
  const account = { id: 'user-1', email: 'student@charlotte.edu', password: 'correct horse' }
  let session = loggedIn
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const me = { id: account.id, email: account.email }

  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const body = init.body ? JSON.parse(String(init.body)) : {}
    if (url === '/api/auth/me') return session ? json(200, me) : json(401, { error: 'Not logged in.' })
    if (url === '/api/auth/login') {
      if (body.email === account.email && body.password === account.password) {
        session = true
        return json(200, me)
      }
      return json(401, { error: 'Email or password is incorrect.' })
    }
    if (url === '/api/auth/signup') {
      session = true
      return json(201, { id: 'user-2', email: body.email })
    }
    if (url === '/api/auth/logout') {
      session = false
      return new Response(null, { status: 204 })
    }
    if (url === '/api/applications' && method === 'GET') {
      return session ? json(200, []) : json(401, { error: 'Please log in to see your applications.' })
    }
    return json(404, { error: 'Unknown API route.' })
  })
  vi.stubGlobal('fetch', fetchMock)
  const calls = (path: string) => fetchMock.mock.calls.filter(([url]) => url === path)
  return { account, calls }
}

beforeEach(() => {
  window.location.hash = '#/jobs'
})
afterEach(() => {
  window.location.hash = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Job Tracker login', () => {
  it('shows the login form instead of the tracker when nobody is logged in', async () => {
    const server = fakeAuthServer()
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Job Tracker' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
    expect(server.calls('/api/applications')).toHaveLength(0)
  })

  it('shows the server message for a wrong password and stays on the login form', async () => {
    const { account } = fakeAuthServer()
    render(<App />)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), account.email)
    await user.type(screen.getByLabelText('Password'), 'wrong password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('logs in, shows the tracker and who is logged in, then logs out', async () => {
    const { account } = fakeAuthServer()
    render(<App />)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), account.email)
    await user.type(screen.getByLabelText('Password'), account.password)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Job Tracker' })).toBeInTheDocument()
    expect(await screen.findByText('No applications yet')).toBeInTheDocument()
    expect(screen.getByText(`Logged in as ${account.email}`)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Log out' }))
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Job Tracker' })).not.toBeInTheDocument()
  })

  it('goes straight to the tracker when already logged in', async () => {
    fakeAuthServer({ loggedIn: true })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Job Tracker' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()
  })

  it('creates an account, checking the password length before sending anything', async () => {
    const server = fakeAuthServer()
    render(<App />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Create one' }))
    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')

    await user.type(screen.getByLabelText('Email'), 'new@charlotte.edu')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters.')
    expect(server.calls('/api/auth/signup')).toHaveLength(0)

    await user.type(screen.getByLabelText('Password'), ' and longer')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Job Tracker' })).toBeInTheDocument()
    expect(screen.getByText('Logged in as new@charlotte.edu')).toBeInTheDocument()
  })

  it('never saves the login in localStorage', async () => {
    const { account } = fakeAuthServer()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    render(<App />)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), account.email)
    await user.type(screen.getByLabelText('Password'), account.password)
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await screen.findByRole('heading', { name: 'Job Tracker' })

    const written = setItem.mock.calls.map(([key, value]) => `${key}=${value}`).join('\n')
    expect(written).not.toContain(account.password)
    expect(written).not.toMatch(/session|token/i)
  })
})
