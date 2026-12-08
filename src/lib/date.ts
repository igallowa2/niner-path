const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

function dateOnlyToUtc(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

/** Returns the number of calendar days between an applied date and today. */
export function daysSinceApplying(appliedDate: string, now = new Date()): number {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.floor((today - dateOnlyToUtc(appliedDate)) / MILLISECONDS_PER_DAY)
}

/** Today's date as YYYY-MM-DD in the student's own time zone. */
export function todayIso(now = new Date()): string {
  return toIso(now)
}

/** A Date as YYYY-MM-DD (local time). */
export function toIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The date `days` after a YYYY-MM-DD date (negative goes back). */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return toIso(new Date(year, month - 1, day + days))
}

/** Whole days from today until a YYYY-MM-DD date: 0 = today, 1 = tomorrow, negative = past. */
export function daysUntil(date: string, now = new Date()): number {
  return -daysSinceApplying(date.slice(0, 10), now)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-10-08" -> "Oct 8" */
export function shortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}`
}

/** "2026-10-08" -> { month: "OCT", day: "08" }, for date tiles. */
export function dateTile(date: string): { month: string; day: string } {
  const [, month, day] = date.split('-').map(Number)
  return { month: MONTHS[month - 1].toUpperCase(), day: String(day).padStart(2, '0') }
}

/** "2026-10" style month number (1-12) -> "October" */
export function monthName(month: number): string {
  return LONG_MONTHS[month - 1]
}

/** "2026-10-15T10:00" -> "10 AM", "2026-10-15T13:30" -> "1:30 PM" */
export function shortTime(dateTime: string): string {
  const [h, m] = dateTime.slice(11, 16).split(':').map(Number)
  if (Number.isNaN(h)) return ''
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}

/** "Tuesday, December 8, 2026" */
export function longDate(now = new Date()): string {
  return now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

/**
 * The next semester to plan for, named like the term offerings file ("Spring 2027").
 * Aug-Dec plans Spring of next year; Jan-Apr plans Fall; May-Jul plans Fall.
 */
export function nextSemester(now = new Date()): string {
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  if (month >= 8) return `Spring ${year + 1}`
  return `Fall ${year}`
}
