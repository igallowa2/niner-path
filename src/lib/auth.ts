/**
 * Log in, sign up, and log out through our API server (server/auth.ts).
 *
 * The login lives in an httpOnly cookie that the browser sends automatically and that
 * JavaScript can't read. Nothing about the login is saved in localStorage.
 */
import type { AuthUser } from '../../shared/api'
import { ApiRequestError, request } from './storage'

export type { AuthUser }

/** Who is logged in, or null if nobody is (or the server can't be reached). */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const user = await request<AuthUser>('/api/auth/me')
    return user && typeof user.email === 'string' ? user : null
  } catch {
    // 401 = not logged in. If the server is down, the login form will say so when they try.
    return null
  }
}

export function logIn(email: string, password: string): Promise<AuthUser> {
  return request<AuthUser>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export function signUp(email: string, password: string): Promise<AuthUser> {
  return request<AuthUser>('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export function logOut(): Promise<void> {
  return request<void>('/api/auth/logout', { method: 'POST' })
}

/** True when a request failed because nobody is logged in. */
export function isLoggedOutError(err: unknown): boolean {
  return err instanceof ApiRequestError && err.status === 401
}
