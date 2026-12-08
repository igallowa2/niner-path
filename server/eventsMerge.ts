/** Puts NinerEngage and Campus Events lists together without listing the same event twice. */
import type { CampusEventItem } from '../shared/events'

export const SAME_EVENT_WINDOW_MS = 15 * 60 * 1000
/** Longer than this isn't really an event (for example a "Become a member!" post that runs for years). */
export const MAX_EVENT_LENGTH_MS = 30 * 24 * 60 * 60 * 1000

/** false for "events" that last more than 30 days. */
export function isRealEvent(event: CampusEventItem): boolean {
  if (!event.endsOn) return true
  return Date.parse(event.endsOn) - Date.parse(event.startsOn) <= MAX_EVENT_LENGTH_MS
}

/** "Fall Career Fair!" and "fall career  fair" are the same title. */
export function normalizeTitle(title: string): string {
  return title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Both lists, sorted by start time. If an event is on both sites (same title, starting within
 * 15 minutes), the NinerEngage copy is kept, because it has the host club and perks, and the
 * Campus Events link is added to it.
 */
export function mergeEvents(engage: CampusEventItem[], campus: CampusEventItem[]): CampusEventItem[] {
  const merged = engage.filter(isRealEvent).map((e) => ({ ...e }))
  const byTitle = new Map<string, CampusEventItem[]>()
  for (const e of merged) {
    const key = normalizeTitle(e.title)
    byTitle.set(key, [...(byTitle.get(key) ?? []), e])
  }

  for (const c of campus.filter(isRealEvent)) {
    const start = Date.parse(c.startsOn)
    const twin = (byTitle.get(normalizeTitle(c.title)) ?? []).find(
      (e) => Math.abs(Date.parse(e.startsOn) - start) <= SAME_EVENT_WINDOW_MS,
    )
    if (twin) {
      if (!twin.campusUrl) twin.campusUrl = c.campusUrl
      if (twin.experience === 'inperson' && c.experience !== 'inperson') {
        twin.experience = c.experience
        twin.streamUrl = c.streamUrl
      }
      if (c.perks.includes('Free') && !twin.perks.includes('Free')) twin.perks = [...twin.perks, 'Free']
    } else {
      merged.push(c)
    }
  }

  return merged.sort((a, b) => Date.parse(a.startsOn) - Date.parse(b.startsOn) || a.title.localeCompare(b.title))
}
