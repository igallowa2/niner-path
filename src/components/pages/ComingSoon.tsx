import type { ReactNode } from 'react'
import { profileSummary } from '../../lib/profile'
import { useStore } from '../../store/hooks'
import '../dashboard/dashboard.css'

function Placeholder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>{title}</h1>
          <p>Coming soon.</p>
        </div>
      </header>
      <section className="dash-card">{children}</section>
    </div>
  )
}

export function AskNinerPath() {
  return (
    <Placeholder title="Ask Niner Path">
      <p className="card-note">You'll be able to ask questions about your degree and career plans here. This page is coming soon.</p>
      <a className="np-button secondary" href="#/dashboard">Back to dashboard</a>
    </Placeholder>
  )
}

export function MyProfile() {
  const { profile } = useStore().state
  return (
    <Placeholder title="My Profile">
      <p><strong>{[profile.firstName, profile.lastName].filter(Boolean).join(' ')}</strong></p>
      <p className="card-note">{profileSummary(profile)}</p>
      <p className="card-note">A full profile page is coming soon. For now you can change your answers from onboarding.</p>
      <a className="np-button primary" href="#/onboarding">Edit my profile</a>
    </Placeholder>
  )
}

export function Settings() {
  const { state, dispatch } = useStore()
  return (
    <Placeholder title="Settings">
      <p className="card-note">More settings are coming soon.</p>
      {state.usingSampleData && (
        <div className="card-empty">
          <p>
            Your degree progress, course plan, events, skills, and clubs are sample data right now.
            Removing it clears those (your job applications stay as they are).
          </p>
          <button
            type="button"
            className="np-button secondary"
            onClick={() => {
              if (window.confirm('Remove the sample data? This clears your courses, plan, events, skills to build, and clubs.')) {
                dispatch({ type: 'sample/clear', skills: state.profile.skills })
              }
            }}
          >
            Remove sample data
          </button>
        </div>
      )}
    </Placeholder>
  )
}
