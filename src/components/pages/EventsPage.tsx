import { useState } from 'react'
import { useStore } from '../../store/hooks'
import { getUpcomingEvents } from '../../store/selectors'
import { EVENT_TYPES, type EventType } from '../../store/types'
import { EventCard } from '../dashboard/EventsRow'
import { CardTitle, EmptyState } from '../dashboard/parts'
import '../dashboard/dashboard.css'

/** All upcoming campus events, with RSVP. RSVPs show up on the dashboard right away. */
export function EventsPage() {
  const { state, now, dispatch } = useStore()
  const [type, setType] = useState<EventType | ''>('')
  const [goingOnly, setGoingOnly] = useState(false)
  const events = getUpcomingEvents(state, now).filter((e) => (!type || e.type === type) && (!goingOnly || e.rsvp))
  const going = state.events.filter((e) => e.rsvp).length

  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>Campus events</h1>
          <p>Career fairs, info sessions, and club meetings. You're going to {going} {going === 1 ? 'event' : 'events'}.</p>
        </div>
      </header>

      <section className="dash-card" aria-labelledby="all-events-title">
        <CardTitle
          id="all-events-title"
          title="Upcoming"
          subtitle={`${events.length} ${events.length === 1 ? 'event' : 'events'}`}
          action={
            <div className="inline-form">
              <select aria-label="Event type" value={type} onChange={(e) => setType(e.target.value as EventType | '')} className="np-select">
                <option value="">All types</option>
                {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <label className="np-check">
                <input type="checkbox" checked={goingOnly} onChange={(e) => setGoingOnly(e.target.checked)} /> Only events I'm going to
              </label>
            </div>
          }
        />
        {events.length === 0 ? (
          state.events.length === 0
            ? <EmptyState text="No campus events yet. Check back soon." action="Back to dashboard" href="#/dashboard" />
            : <p className="card-note">No events match these filters.</p>
        ) : (
          <div className="events-grid">
            {events.map((e) => (
              <EventCard key={e.id} event={e} onToggleRsvp={() => dispatch({ type: 'events/toggleRsvp', id: e.id })} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
