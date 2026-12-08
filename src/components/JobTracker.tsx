import { Fragment, useEffect, useState } from 'react'
import type { Application, ApplicationInput, Status } from '../types'
import { useStore } from '../store/hooks'
import { AddApplicationForm } from './AddApplicationForm'
import { ApplicationCard } from './ApplicationCard'
import { FollowUpReminder } from './FollowUpReminder'

type Notice = { kind: 'success' | 'error'; text: string } | null

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}

interface Props {
  /** Open with this application highlighted (from a dashboard card). */
  focusId?: string
  /** Open with the add form showing (from "+ Add application" on the dashboard). */
  startAdding?: boolean
}

/** The list of applications. The data lives in the shared store, so the dashboard updates too. */
export function JobTracker({ focusId = '', startAdding = false }: Props) {
  const { state, addApplication: saveApplication, changeApplicationStatus, removeApplication: deleteApp, reloadApplications } = useStore()
  const { items: apps, status, error: loadError } = state.applications
  const loading = status === 'loading'
  const [showForm, setShowForm] = useState(startAdding)
  const [notice, setNotice] = useState<Notice>(null)

  // Scroll to the application opened from the dashboard once it's on the page.
  const focusedReady = !!focusId && apps.some((a) => a.id === focusId)
  useEffect(() => {
    if (!focusedReady) return
    const card = document.getElementById(`app-${focusId}`)
    card?.scrollIntoView?.({ block: 'center' })
    card?.focus()
  }, [focusId, focusedReady])

  // If saving fails, this throws and the form stays open to show the error.
  async function addApplication(input: ApplicationInput) {
    const app = await saveApplication(input)
    setShowForm(false)
    setNotice({ kind: 'success', text: `Added ${app.role} at ${app.company}.` })
  }

  async function changeStatus(id: string, status: Status) {
    setNotice(null)
    try {
      await changeApplicationStatus(id, status)
    } catch (err) {
      setNotice({ kind: 'error', text: `Couldn't update the status. ${errorText(err)}` })
    }
  }

  async function removeApplication(app: Application) {
    if (!window.confirm(`Delete ${app.role} at ${app.company}? This can't be undone.`)) return
    setNotice(null)
    try {
      await deleteApp(app.id)
      setNotice({ kind: 'success', text: `Deleted ${app.role} at ${app.company}.` })
    } catch (err) {
      setNotice({ kind: 'error', text: `Couldn't delete the application. ${errorText(err)}` })
    }
  }

  function retryLoad() {
    reloadApplications()
  }

  function openForm() {
    setNotice(null)
    setShowForm(true)
  }

  return (
    <section className="tracker">
      <header className="tracker-header">
        <div>
          <h1>Job Tracker</h1>
          <p className="muted">My Applications <span className="count" data-testid="app-count">{apps.length}</span></p>
        </div>
        <button className="btn primary" onClick={openForm}>+ Add application</button>
      </header>

      {notice && (
        <p className={`toast${notice.kind === 'error' ? ' toast-error' : ''}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}

      {loading ? (
        <p className="muted" role="status">Loading your applications…</p>
      ) : loadError ? (
        <div className="empty" role="alert">
          <h2>Couldn't load your applications</h2>
          <p className="muted">{loadError}</p>
          <button className="btn primary" onClick={retryLoad}>Try again</button>
        </div>
      ) : apps.length === 0 ? (
        <div className="empty">
          <h2>No applications yet</h2>
          <p className="muted">Add your first job to start tracking your search.</p>
          <button className="btn primary" onClick={openForm}>+ Add application</button>
        </div>
      ) : (
        <div className="list">
          {apps.map((a) => (
            <Fragment key={a.id}>
              <FollowUpReminder app={a} />
              <ApplicationCard app={a} onStatusChange={changeStatus} onDelete={removeApplication} focused={a.id === focusId} />
            </Fragment>
          ))}
        </div>
      )}

      {showForm && <AddApplicationForm onSave={addApplication} onCancel={() => setShowForm(false)} />}
    </section>
  )
}
