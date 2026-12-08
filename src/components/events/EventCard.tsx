import { dateTile, shortDate } from '../../lib/date'
import { campusDay, eventTimeLabel } from '../../lib/eventTime'
import type { CampusEvent } from '../../store/types'

interface Props {
  event: CampusEvent
  going: boolean
  onToggleGoing: () => void
  /** Why it was suggested ("Hosted by a club you joined"), shown under the title. */
  reason?: string
  /** Smaller card for the dashboard: no image or description. */
  compact?: boolean
}

const SOURCE_LABEL = { engage: 'Student org', campus: 'University' } as const

/** One campus event: picture, what/when/where, perks, Going, and links to the real event pages. */
export function EventCard({ event, going, onToggleGoing, reason, compact = false }: Props) {
  const tile = dateTile(campusDay(event.startsOn))
  const where =
    event.experience === 'virtual' ? 'Virtual' : event.experience === 'hybrid' ? [event.location, 'or virtual'].filter(Boolean).join(' ') : event.location

  return (
    <article className={`event-card${compact ? ' compact' : ''}${going ? ' going' : ''}`} aria-label={event.title}>
      {!compact && event.imageUrl ? (
        <img className="event-image" src={event.imageUrl} alt="" loading="lazy" />
      ) : (
        <div className="date-tile" aria-hidden="true"><small>{tile.month}</small><strong>{tile.day}</strong></div>
      )}
      <div className="event-body">
        <div className="event-tags">
          <span className={`source-badge source-${event.source}`}>{SOURCE_LABEL[event.source]}</span>
          {event.theme && <span className="type-tag">{event.theme}</span>}
          {event.experience !== 'inperson' && <span className="type-tag type-virtual">{event.experience === 'virtual' ? 'Virtual' : 'Hybrid'}</span>}
        </div>
        <h3>{event.title}</h3>
        {event.hostName && <p className="event-host">{event.hostName}</p>}
        <p className="event-meta">
          {shortDate(campusDay(event.startsOn))} · {eventTimeLabel(event)}{where ? ` · ${where}` : ''}
        </p>
        {reason && <p className="event-reason">{reason}</p>}
        {!compact && event.description && <p>{event.description}</p>}
        {event.perks.length > 0 && (
          <ul className="perk-tags" aria-label="Perks">{event.perks.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <div className="event-actions">
          <button
            type="button"
            className={`event-rsvp${going ? ' active' : ''}`}
            aria-pressed={going}
            aria-label={`Going to ${event.title}`}
            onClick={onToggleGoing}
          >
            {going ? '✓ Going' : 'Going?'}
          </button>
          {event.streamUrl && (
            <a className="text-link" href={event.streamUrl} target="_blank" rel="noopener noreferrer">Join online ↗</a>
          )}
          {event.engageUrl && (
            <a className="text-link" href={event.engageUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${event.title} on NinerEngage (opens in a new tab)`}>
              View on NinerEngage ↗
            </a>
          )}
          {event.campusUrl && (
            <a className="text-link" href={event.campusUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${event.title} on Campus Events (opens in a new tab)`}>
              View on Campus Events ↗
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
