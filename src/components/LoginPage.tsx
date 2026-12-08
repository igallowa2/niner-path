import { useState, type FormEvent } from 'react'
import { logIn, signUp, type AuthUser } from '../lib/auth'

const MIN_PASSWORD_LENGTH = 8 // the server checks this too (server/auth.ts)

interface Props {
  onLoggedIn: (user: AuthUser) => void
}

/** Log in or create an account. Shown instead of the Job Tracker when nobody is logged in. */
export function LoginPage({ onLoggedIn }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isSignup = mode === 'signup'

  function switchMode() {
    setMode(isSignup ? 'login' : 'signup')
    setError('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    if (isSignup && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const user = isSignup ? await signUp(email, password) : await logIn(email, password)
      onLoggedIn(user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <h1>{isSignup ? 'Create an account' : 'Log in'}</h1>
        <p className="muted">
          {isSignup ? 'Make an account to keep your own job applications.' : 'Log in to see and manage your job applications.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              aria-describedby={isSignup ? 'auth-password-hint' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignup && <p id="auth-password-hint" className="muted small">At least {MIN_PASSWORD_LENGTH} characters.</p>}
          </div>

          {error && <p className="error" role="alert">{error}</p>}

          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="muted small">
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <button type="button" className="auth-switch" onClick={switchMode}>
            {isSignup ? 'Log in' : 'Create one'}
          </button>
        </p>
      </div>
    </section>
  )
}
