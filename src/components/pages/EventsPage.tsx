import { useState } from 'react'
import { EVENT_CATEGORIES, type EventSource } from '../../../shared/events'
import { campusDay, dayHeading, daysBetween } from '../../lib/eventTime'
import { useStore } from '../../store/hooks'
import { eventReason, getUpcomingEvents, isGoing, joinedHost } from '../../store/selectors'
import type { CampusEvent } from '../../store/types'
import { CardTitle, EmptyState } from '../dashboard/parts'
import { EventCard } from '../events/EventCard'
import '../dashboard/dashboard.css'

const PAGE = 30
const SOURCES: { value: EventSource | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'engage', label: 'Student orgs' },
  { value: 'campus', label: 'University' },
]

/** Real upcoming events from NinerEngage and Campus Events, grouped by day. "Going" is saved locally. */
export function EventsPage() {
  const { state, now, dispatch, reloadEvents } = useStore()
  const { status, error, sources } = state.events
  const [category, setCategory] = useState('')
  const [source, setSource] = useState<EventSource | ''>('')
  const [freeFood, setFreeFood] = useState(false)
  const [thisWeek, setThisWeek] = useState(false)
  const [myClubs, setMyClubs] = useState(false)
  const [goingOnly, setGoingOnly] = useState(false)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const today = campusDay(now)
  const search = query.trim().toLowerCase()
  const all = getUpcomingEvents(state, now)
  const events = all.filter((e) => {
    if (category && !e.categories.includes(category as CampusEvent['categories'][number])) return false
    if (source && e.source !== source) return false
    if (freeFood && !e.perks.includes('Free Food')) return false
    if (thisWeek && daysBetween(today, campusDay(e.startsOn)) > 6) return false
    if (myClubs && !joinedHost(state, e)) return false
    if (goingOnly && !isGoing(state, e)) return false
    return !search || [e.title, e.hostName, e.location, e.description].some((t) => t.toLowerCase().includes(search))
  })
  const shown = events.slice(0, limit)
  const goingCount = all.filter((e) => isGoing(state, e)).length
  const joinedCount = state.involvement.filter((c) => c.joined).length

  // Group by Charlotte calendar day. Events that started earlier and are still going show under today.
  const days: { day: string; events: CampusEvent[] }[] = []
  for (const e of shown) {
    const day = campusDay(e.startsOn) < today ? today : campusDay(e.startsOn)
    const group = days.find((d) => d.day === day)
    if (group) group.events.push(e)
    else days.push({ day, events: [e] })
  }

  const resetLimit = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(PAGE) }
  const down = (['engage', 'campus'] as const).filter((s) => sources[s] !== 'ok')
  const SITE = { engage: 'NinerEngage', campus: 'Campus Events' } as const

  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>Campus events</h1>
          <p>
            Student org events from NinerEngage and university events from Campus Events. You're going to {goingCount}{' '}
            {goingCount === 1 ? 'event' : 'events'}.
          </p>
        </div>
      </header>

      <p className="card-note going-note">
        <strong>About "Going":</strong> it's saved in Niner Path only, so you can keep track of your plans. To RSVP for
        real, open the event on NinerEngage or Campus Events.
      </p>

      <section className="dash-card" aria-labelledby="all-events-title">
        <CardTitle
          id="all-events-title"
          title="Upcoming"
          subtitle={status === 'ready' ? `${events.length} of ${all.length} events` : undefined}
        />

        <div className="event-filters">
          <input
            type="search"
            className="np-input"
            aria-label="Search events"
            placeholder="Search events, hosts, or places"
            value={query}
            onChange={(e) => resetLimit(setQuery)(e.target.value)}
          />
          <select className="np-select" aria-label="Category" value={category} onChange={(e) => resetLimit(setCategory)(e.target.value)}>
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <div className="segmented" role="group" aria-label="Source">
            {SOURCES.map((s) => (
              <button
                key={s.label}
                type="button"
                className={source === s.value ? 'active' : ''}
                aria-pressed={source === s.value}
                onClick={() => resetLimit(setSource)(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <label className="np-check"><input type="checkbox" checked={freeFood} onChange={(e) => resetLimit(setFreeFood)(e.target.checked)} /> Free food</label>
          <label className="np-check"><input type="checkbox" checked={thisWeek} onChange={(e) => resetLimit(setThisWeek)(e.target.checked)} /> This week</label>
          <label className="np-check"><input type="checkbox" checked={myClubs} onChange={(e) => resetLimit(setMyClubs)(e.target.checked)} /> Clubs I joined</label>
          <label className="np-check"><input type="checkbox" checked={goingOnly} onChange={(e) => resetLimit(setGoingOnly)(e.target.checked)} /> Going</label>
        </div>

        {status === 'ready' && down.length > 0 && (
          <p className="card-note" role="status">
            {down.map((s) => (sources[s] === 'stale'
              ? `${SITE[s]} isn't responding, so its events may be a little out of date.`
              : `${SITE[s]} isn't responding, so its events aren't shown right now.`)).join(' ')}
          </p>
        )}

        {status === 'loading' ? (
          <p className="card-note" role="status">Loading campus events…</p>
        ) : status === 'error' ? (
          <div className="card-empty" role="alert">
            <p>{error}</p>
            <button type="button" className="np-button secondary" onClick={reloadEvents}>Try again</button>
          </div>
        ) : all.length === 0 ? (
          <EmptyState text="No upcoming campus events right now. Check back soon." action="Back to dashboard" href="#/dashboard" />
        ) : events.length === 0 ? (
          myClubs && joinedCount === 0
            ? <EmptyState text="You haven't joined any clubs yet, so there are no club events to show." action="Find clubs" href="#/involvement" />
            : <p className="card-note">No events match these filters.</p>
        ) : (
          <>
            {days.map(({ day, events: dayEvents }) => (
              <section key={day} className="event-day" aria-label={dayHeading(day)}>
                <h3 className="event-day-heading">
                  {day === today ? 'Today' : daysBetween(today, day) === 1 ? 'Tomorrow' : dayHeading(day)}
                  {day === today || daysBetween(today, day) === 1 ? <>{' '}<span>· {dayHeading(day)}</span></> : null}
                </h3>
                <div className="event-list">
                  {dayEvents.map((e) => (
                    <EventCard
                      key={e.id}
                      event={e}
                      going={isGoing(state, e)}
                      reason={eventReason(state, e)}
                      onToggleGoing={() => dispatch({ type: 'events/toggleGoing', id: e.id })}
                    />
                  ))}
                </div>
              </section>
            ))}
            {events.length > limit && (
              <button type="button" className="np-button secondary" onClick={() => setLimit((n) => n + PAGE)}>
                Show more events
              </button>
            )}
          </>
        )}
      </section>
    </div>
  )
}
