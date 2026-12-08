import { dateTile } from '../../lib/date'
import { useStore } from '../../store/hooks'
import { daysLeftLabel, getUpcomingDeadlines } from '../../store/selectors'
import { CardTitle, EmptyState } from './parts'

export function DeadlinesCard() {
  const { state, now } = useStore()
  const deadlines = getUpcomingDeadlines(state, now)

  return (
    <section className="dash-card" aria-labelledby="deadlines-title">
      <CardTitle
        id="deadlines-title"
        title="The next two weeks"
        subtitle={deadlines.length ? `${deadlines.length} ${deadlines.length === 1 ? 'date' : 'dates'} coming up` : undefined}
      />
      {deadlines.length === 0 ? (
        <EmptyState text="Nothing due in the next two weeks. RSVP to an event or add an application date." action="Browse events" href="#/events" />
      ) : (
        <ul className="row-list">
          {deadlines.map((d) => {
            const tile = dateTile(d.date)
            return (
              <li key={d.id}>
                <a className="deadline-row" href={d.href}>
                  <strong>{tile.month} {tile.day}</strong>
                  <div>
                    <b>{d.title}</b>
                    <small>{d.subtext}</small>
                  </div>
                  <span className={`days-pill${d.daysLeft <= 2 ? ' soon' : ''}`}>{daysLeftLabel(d.daysLeft)}</span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
