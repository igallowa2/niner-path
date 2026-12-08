import { useStore } from '../../store/hooks'
import { boardCardDate, getBoardColumns, getNeedsAttentionCount, needsAttention } from '../../store/selectors'
import { CardTitle, EmptyState } from './parts'

/** The four Job Tracker columns, small. Cards open the application in the Job Tracker. */
export function JobTrackerBoard() {
  const { state, now, reloadApplications } = useStore()
  const { status, error, items } = state.applications
  const attention = getNeedsAttentionCount(state, now)
  const columns = getBoardColumns(state)

  return (
    <section className="dash-card" aria-labelledby="board-title">
      <CardTitle
        id="board-title"
        title="Job tracker"
        subtitle={status === 'ready' ? `${items.length} ${items.length === 1 ? 'application' : 'applications'} · ${attention} need attention` : undefined}
        action={<a className="np-button primary" href="#/jobs?add=1">+ Add application</a>}
      />

      {status === 'loading' ? (
        <p className="card-note" role="status">Loading your applications…</p>
      ) : status === 'error' ? (
        <div className="card-empty" role="alert">
          <p>{error}</p>
          <button type="button" className="np-button secondary" onClick={reloadApplications}>Try again</button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState text="No applications yet. Save a job to start tracking it here." action="Find jobs" href="#/find-jobs" />
      ) : (
        <div className="dashboard-board">
          {columns.map(({ status: column, apps }) => (
            <section key={column} className={`board-column tone-${column.toLowerCase()}`} aria-label={`${column}, ${apps.length}`}>
              <header><i aria-hidden="true" /><strong>{column}</strong><span>{apps.length}</span></header>
              {apps.map((app) => (
                <a key={app.id} className={`board-card${needsAttention(app, now) ? ' attention' : ''}`} href={`#/jobs?app=${encodeURIComponent(app.id)}`}>
                  <strong>{app.company}</strong>
                  <p>{app.role}</p>
                  <small>{boardCardDate(app, now)}</small>
                </a>
              ))}
            </section>
          ))}
        </div>
      )}
    </section>
  )
}
