/**
 * Month/year dates for My Profile ("2026-03"), shown and counted the way LinkedIn does.
 */
import { isMonth } from '../../shared/profile'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** This month as "YYYY-MM" (local time). */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** "2026-03" -> "Mar 2026". "" for a missing or bad value. */
export function formatMonth(value: string): string {
  if (!isMonth(value)) return ''
  const [y, m] = value.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

/**
 * Months from start to end, counting both the start and the end month (like LinkedIn:
 * Mar 2026 to Dec 2026 is 10 months). A missing end means "now". 0 if the dates can't be read.
 */
export function monthsBetween(start: string, end: string, now: Date): number {
  const last = end || monthOf(now)
  if (!isMonth(start) || !isMonth(last)) return 0
  const [sy, sm] = start.split('-').map(Number)
  const [ey, em] = last.split('-').map(Number)
  return Math.max(0, (ey - sy) * 12 + (em - sm) + 1)
}

/** 27 -> "2 yrs 3 mos", 12 -> "1 yr", 1 -> "1 mo". "" for 0. */
export function formatDuration(months: number): string {
  if (months <= 0) return ''
  const years = Math.floor(months / 12)
  const rest = months % 12
  const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '')
  return [part(years, 'yr', 'yrs'), part(rest, 'mo', 'mos')].filter(Boolean).join(' ')
}

/**
 * "Mar 2026 - Present · 10 mos", "Jan 2024 - May 2024 · 5 mos", or "Aug 2023 - Dec 2026" (no duration).
 * `current` = still going. Without a start date, just the end ("Dec 2026") or "".
 */
export function dateRange(start: string, end: string, current: boolean, now: Date, withDuration = true): string {
  const from = formatMonth(start)
  const to = current ? 'Present' : formatMonth(end)
  if (!from) return to === 'Present' ? '' : to
  const range = to ? `${from} - ${to}` : from
  if (!withDuration || (!to && !current)) return range
  const length = formatDuration(monthsBetween(start, current ? '' : end, now))
  return length ? `${range} · ${length}` : range
}

/** "December 2026" (onboarding's graduation term) -> "2026-12". "" if it can't be read. */
export function monthFromTerm(term: string): string {
  const m = term.trim().match(/^([A-Za-z]+)\s+(\d{4})$/)
  if (!m) return ''
  const index = MONTH_NAMES.findIndex((name) => name.toLowerCase() === m[1].toLowerCase())
  return index >= 0 ? `${m[2]}-${String(index + 1).padStart(2, '0')}` : ''
}
