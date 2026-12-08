import { dateTile, monthName } from '../../lib/date'
import { useStore } from '../../store/hooks'
import { getRsvpCountThisMonth, getUpcomingEvents } from '../../store/selectors'
import type { CampusEvent } from '../../store/types'
import { CardTitle, EmptyState } from './parts'

/** The date block, type tag, and RSVP button for one event. Also used on the Events page. */
export function EventCard({ event, onToggleRsvp }: { event: CampusEvent; onToggleRsvp: () => void }) {
  const tile = dateTile(event.date)
  return (
    <article className="event-card">
      <div className="date-tile" aria-hidden="true"><small>{tile.month}</small><strong>{tile.day}</strong></div>
      <div>
        <span className={`type-tag type-${event.type.toLowerCase().replace(/\s+/g, '-')}`}>{event.type}</span>
        <h3>{event.title}</h3>
        <p className="event-meta">{tile.month} {tile.day}{event.time ? ` · ${event.time}` : ''}{event.location ? ` · ${event.location}` : ''}</p>
        <p>{event.description}</p>
        <button
          type="button"
          className={`event-rsvp${event.rsvp ? ' active' : ''}`}
          aria-pressed={event.rsvp}
          aria-label={event.rsvp ? `Cancel RSVP for ${event.title}` : `RSVP to ${event.title}`}
          onClick={onToggleRsvp}
        >
          {event.rsvp ? "✓ Going · Cancel" : 'RSVP'}
        </button>
      </div>
    </article>
  )
}

export function EventsRow() {
  const { state, now, dispatch } = useStore()
  const upcoming = getUpcomingEvents(state, now).slice(0, 3)
  const rsvps = getRsvpCountThisMonth(state, now)
  const month = monthName(now.getMonth() + 1)

  return (
    <section className="dash-card" aria-labelledby="events-title">
      <CardTitle
        id="events-title"
        title="Campus events"
        subtitle={`${rsvps} ${rsvps === 1 ? 'RSVP' : 'RSVPs'} in ${month}`}
        action={<a className="text-link" href="#/events">View all events →</a>}
      />
      {upcoming.length === 0 ? (
        <EmptyState text="No upcoming events right now." action="View all events" href="#/events" />
      ) : (
        <div className="events-grid">
          {upcoming.map((e) => (
            <EventCard key={e.id} event={e} onToggleRsvp={() => dispatch({ type: 'events/toggleRsvp', id: e.id })} />
          ))}
        </div>
      )}
    </section>
  )
}
