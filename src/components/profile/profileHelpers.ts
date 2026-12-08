/** Sorting and labels for the profile lists (kept apart from the components for fast refresh). */
import { sameSkill, type ProfileData, type SectionItem } from '../../../shared/profile'
import { formatDuration, monthOf, monthsBetween } from '../../lib/monthYear'
import type { SkillEntry, SkillGroup } from '../../store/selectors'
import { itemName } from './sections'

export type Experience = SectionItem<'experience'>

interface Dated {
  startMonth: string
  endMonth: string
  current?: boolean
}

/** Newest first: current ones, then by end date, then by start date. */
export function byNewest<T extends Dated>(items: T[], now: Date): T[] {
  const today = monthOf(now)
  const end = (i: T) => (i.current ? today : i.endMonth || i.startMonth)
  return [...items].sort((a, b) => Number(!!b.current) - Number(!!a.current) || end(b).localeCompare(end(a)) || b.startMonth.localeCompare(a.startMonth))
}

/** Roles in a row at the same organization are shown together, like LinkedIn. */
export function groupExperience(items: Experience[], now: Date): Experience[][] {
  const groups: Experience[][] = []
  for (const item of byNewest(items, now)) {
    const last = groups[groups.length - 1]
    if (last && sameSkill(last[0].organization, item.organization)) last.push(item)
    else groups.push([item])
  }
  return groups
}

/** Total time at an organization: from the earliest start to the latest end (or now). */
export function totalTime(roles: Experience[], now: Date): string {
  const start = roles.map((r) => r.startMonth).filter(Boolean).sort()[0] ?? ''
  const current = roles.some((r) => r.current)
  const end = current ? '' : roles.map((r) => r.endMonth).filter(Boolean).sort().reverse()[0] ?? ''
  return formatDuration(monthsBetween(start, end, now))
}

/** "Associated with Data Analyst Intern at Truist" */
export function associationLabel(value: string, data: ProfileData): string {
  const [kind, id] = value.split(':')
  if (kind === 'experience') {
    const e = data.experience.find((x) => x.id === id)
    return e ? itemName('experience', e) : ''
  }
  if (kind === 'education') return data.education.find((x) => x.id === id)?.school ?? ''
  return ''
}


export const GROUP_TITLES: Record<SkillGroup, string> = {
  manual: 'Added by you',
  resume: 'From your resume',
  items: 'From your experience and projects',
  courses: 'From your courses',
}

/** Skills the student added or imported can be removed; the others come from entries or courses. */
export function canRemove(entry: SkillEntry): boolean {
  return !!entry.localName || entry.profileSkillIds.length > 0
}
