import { useStore } from '../../store/hooks'
import { getGettingStarted } from '../../store/selectors'
import { CardTitle, ProgressBar } from './parts'

export function GettingStartedCard() {
  const { state, now } = useStore()
  const { tasks, done, total, percent } = getGettingStarted(state, now)

  return (
    <section className="dash-card" aria-labelledby="getting-started-title">
      <CardTitle id="getting-started-title" title="Getting started" subtitle={`${done} of ${total} complete · ${percent}%`} />
      <ProgressBar value={done} max={total} label="Getting started progress" />
      <ul className="setup-list">
        {tasks.map((task) => (
          <li key={task.id}>
            <a className="setup-task" href={task.href}>
              <span className={`setup-check${task.done ? ' done' : ''}`} aria-hidden="true">{task.done ? '✓' : ''}</span>
              <div>
                <strong>{task.label}</strong>
                <small>{task.done ? 'Done' : task.detail}</small>
              </div>
              <span className="visually-hidden">{task.done ? '(complete)' : '(not done yet)'}</span>
              <b aria-hidden="true">›</b>
            </a>
          </li>
        ))}
      </ul>
      <p className="card-note">
        {done === total
          ? "You're all set. Keep your plan and goals up to date as things change."
          : 'Finish these so Niner Path can tailor your next steps.'}
      </p>
    </section>
  )
}
