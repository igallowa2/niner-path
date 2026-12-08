/**
 * Event dates and times, always shown in Charlotte time (America/New_York),
 * no matter what time zone the student's computer is set to.
 */
import type { CampusEventItem } from '../../shared/events'

export const CAMPUS_TIME_ZONE = 'America/New_York'

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: CAMPUS_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeFormat = new Intl.DateTimeFormat('en-US', { timeZone: CAMPUS_TIME_ZONE, hour: 'numeric', minute: '2-digit' })
const shortDayFormat = new Intl.DateTimeFormat('en-US', { timeZone: CAMPUS_TIME_ZONE, month: 'short', day: 'numeric' })

/** The Charlotte calendar day of a moment, as YYYY-MM-DD. */
export function campusDay(moment: string | Date): string {
  return dayKeyFormat.format(typeof moment === 'string' ? new Date(moment) : moment)
}

/** "6:00 PM" -> "6 PM", "6:30 PM" stays. (Some browsers put a narrow no-break space before PM; use a normal one.) */
function clock(moment: string): string {
  return timeFormat.format(new Date(moment)).replace(/[\u202f\u00a0]/g, ' ').replace(':00', '')
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const utc = (d: string) => {
    const [y, m, day] = d.split('-').map(Number)
    return Date.UTC(y, m - 1, day)
  }
  return Math.round((utc(to) - utc(from)) / (24 * 60 * 60 * 1000))
}

/** "6 PM - 8 PM", "6 PM", "All day", or "6 PM - Dec 9, 2 AM" when it ends on another day. */
export function eventTimeLabel(event: Pick<CampusEventItem, 'startsOn' | 'endsOn' | 'allDay'>): string {
  if (event.allDay) return 'All day'
  const start = clock(event.startsOn)
  if (!event.endsOn) return start
  const end = clock(event.endsOn)
  return campusDay(event.endsOn) === campusDay(event.startsOn) ? `${start} - ${end}` : `${start} - ${shortDayFormat.format(new Date(event.endsOn))}, ${end}`
}

/** "Tuesday, December 8" for a YYYY-MM-DD day. */
export function dayHeading(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' })
}

/** true if it hasn't ended yet. Events with no end time are treated as about 2 hours long. */
export function notOver(event: Pick<CampusEventItem, 'startsOn' | 'endsOn'>, now: Date): boolean {
  const end = event.endsOn ? Date.parse(event.endsOn) : Date.parse(event.startsOn) + 2 * 60 * 60 * 1000
  return end >= now.getTime()
}

const clock24Format = new Intl.DateTimeFormat('en-GB', { timeZone: CAMPUS_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** "18:30" in Charlotte time, for sorting things on the same day. */
export function campusClock24(moment: string): string {
  return clock24Format.format(new Date(moment))
}
