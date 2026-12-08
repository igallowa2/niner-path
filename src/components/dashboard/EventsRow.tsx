import { monthName } from '../../lib/date'
import { useStore } from '../../store/hooks'
import { eventReason, getFeaturedEvents, getRsvpCountThisMonth, isGoing } from '../../store/selectors'
import { EventCard } from '../events/EventCard'
import { CardTitle, EmptyState } from './parts'

/** Three events for the dashboard: ones you're going to, then ones from your clubs and interests. */
export function EventsRow() {
  const { state, now, dispatch, reloadEvents } = useStore()
  const { status, error } = state.events
  const featured = getFeaturedEvents(state, now)
  const going = getRsvpCountThisMonth(state, now)
  const month = monthName(now.getMonth() + 1)

  return (
    <section className="dash-card" aria-labelledby="events-title">
      <CardTitle
        id="events-title"
        title="Campus events"
        subtitle={`${going} ${going === 1 ? 'RSVP' : 'RSVPs'} in ${month}`}
        action={<a className="text-link" href="#/events">View all events →</a>}
      />
      {status === 'loading' ? (
        <p className="card-note" role="status">Loading campus events…</p>
      ) : status === 'error' ? (
        <div className="card-empty" role="alert">
          <p>{error}</p>
          <button type="button" className="np-button secondary" onClick={reloadEvents}>Try again</button>
        </div>
      ) : featured.length === 0 ? (
        <EmptyState text="No campus events in the next two weeks." action="View all events" href="#/events" />
      ) : (
        <div className="events-grid">
          {featured.map((e) => (
            <EventCard
              key={e.id}
              event={e}
              compact
              going={isGoing(state, e)}
              reason={eventReason(state, e)}
              onToggleGoing={() => dispatch({ type: 'events/toggleGoing', id: e.id })}
            />
          ))}
        </div>
      )}
    </section>
  )
}
