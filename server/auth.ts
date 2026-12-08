/**
 * User accounts and login sessions (issue #27, security analysis S1).
 *
 * - Passwords are hashed with bcrypt (bcryptjs), never stored or logged as plain text.
 * - Logging in creates a session: a long random token sent to the browser in an httpOnly cookie
 *   (JavaScript can't read it). The database stores only a SHA-256 hash of the token, so a copy
 *   of the database can't be used to log in.
 * - Nothing about the login is kept in localStorage.
 */
import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import type { CookieOptions, NextFunction, Request, Response } from 'express'
import type { AuthUser } from '../shared/api'
import { prisma } from './db'

export const SESSION_COOKIE = 'np_session'
const SESSION_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const BCRYPT_COST = 12

export const MIN_PASSWORD_LENGTH = 8
/** bcrypt ignores everything after 72 bytes, so longer passwords are rejected instead of cut off. */
export const MAX_PASSWORD_BYTES = 72
const MAX_EMAIL_LENGTH = 254

/** A login or signup problem. `status` is the HTTP status to reply with. */
export class AuthError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'AuthError'
    this.status = status
  }
}

/** The one message for every failed login, so nobody can tell which part was wrong. */
export const LOGIN_FAILED_MESSAGE = 'Email or password is incorrect.'

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function normalizeEmail(value: unknown): string {
  return text(value).trim().toLowerCase()
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Checks signup input. Throws AuthError(400) with a message the student can act on. */
function checkNewAccount(email: string, password: string) {
  if (!email || !password) throw new AuthError(400, 'Enter your email and a password.')
  if (email.length > MAX_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError(400, 'Enter a valid email address.')
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AuthError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new AuthError(400, `Password must be ${MAX_PASSWORD_BYTES} characters or fewer.`)
  }
}

/** Creates an account. Throws AuthError 400 for bad input and 409 if the email is taken. */
export async function signUp(emailInput: unknown, passwordInput: unknown): Promise<AuthUser> {
  const email = normalizeEmail(emailInput)
  const password = text(passwordInput)
  checkNewAccount(email, password)

  const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (taken) throw new AuthError(409, 'An account with this email already exists. Try logging in.')

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
  try {
    const user = await prisma.user.create({ data: { email, passwordHash } })
    return { id: user.id, email: user.email }
  } catch (err) {
    // Two signups with the same email at the same moment: the database's unique rule catches it.
    if ((err as { code?: string }).code === 'P2002') {
      throw new AuthError(409, 'An account with this email already exists. Try logging in.')
    }
    throw err
  }
}

// Compared against when the email doesn't exist, so a wrong email takes as long as a wrong password.
let dummyHash: Promise<string> | null = null
function getDummyHash() {
  dummyHash ??= bcrypt.hash('not-a-real-password', BCRYPT_COST)
  return dummyHash
}

/** Checks an email and password. Throws AuthError(401) with one general message if either is wrong. */
export async function logIn(emailInput: unknown, passwordInput: unknown): Promise<AuthUser> {
  const email = normalizeEmail(emailInput)
  const password = text(passwordInput)
  if (!email || !password) throw new AuthError(400, 'Enter your email and password.')

  const user = await prisma.user.findUnique({ where: { email } })
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()))
  if (!user || !matches) throw new AuthError(401, LOGIN_FAILED_MESSAGE)
  return { id: user.id, email: user.email }
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true, // JavaScript in the page can't read it
    sameSite: 'lax', // other websites can't send it with their requests
    secure: process.env.NODE_ENV === 'production', // HTTPS only once deployed
    path: '/',
  }
}

/** Starts a session for the user and sets the login cookie. */
export async function startSession(res: Response, userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  // Tidy up: remove this user's expired sessions.
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date(now) } } })
  await prisma.session.create({ data: { id: hashToken(token), userId, expiresAt: new Date(now + SESSION_MS) } })
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MS })
}

function readToken(req: Request): string | undefined {
  const token: unknown = req.cookies?.[SESSION_COOKIE]
  return typeof token === 'string' && token ? token : undefined
}

/** The logged-in user for this request, or null (no cookie, unknown token, or expired). */
export async function currentUser(req: Request): Promise<AuthUser | null> {
  const token = readToken(req)
  if (!token) return null
  const id = hashToken(token)
  const session = await prisma.session.findUnique({ where: { id }, include: { user: true } })
  if (!session) return null
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id } })
    return null
  }
  return { id: session.user.id, email: session.user.email }
}

/** Ends this browser's session (if any) and clears the cookie. */
export async function endSession(req: Request, res: Response): Promise<void> {
  const token = readToken(req)
  if (token) await prisma.session.deleteMany({ where: { id: hashToken(token) } })
  res.clearCookie(SESSION_COOKIE, cookieOptions())
}

/** Express middleware: replies 401 unless someone is logged in. Puts the user in res.locals.user. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = await currentUser(req)
  if (!user) {
    res.status(401).json({ error: 'Please log in to see your applications.' })
    return
  }
  res.locals.user = user
  next()
}

/** The logged-in user's id. Only use in routes behind requireUser. */
export function userIdOf(res: Response): string {
  return (res.locals.user as AuthUser).id
}
