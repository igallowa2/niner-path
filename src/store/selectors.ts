/**
 * Selectors: small functions that work out what a page shows from the store's data.
 * Components call these instead of doing their own math, so the dashboard, the sidebar
 * badge, and the other pages always agree.
 */
import type { DegreeData } from '../lib/catalog/data'
import { getDegreeProgress as degreeProgressFromCatalog } from '../lib/catalog/progress'
import { daysUntil, nextSemester, shortDate, shortTime, todayIso } from '../lib/date'
import type { Application, Status } from '../types'
import type { CampusEvent, Club, PlannedCourse, StoreState } from './types'

// ---------- Degree ----------

export interface DegreeSummary {
  completedCredits: number
  inProgressCredits: number
  requiredCredits: number
  /** 0-100 */
  percent: number
}

/** Credits done out of the program's required credits. null until the catalog has loaded. */
export function getDegreeProgress(state: StoreState, degree: DegreeData): DegreeSummary | null {
  if (degree.status !== 'ready') return null
  const p = degreeProgressFromCatalog(state.degree.completedCourses, degree.program, degree.catalog)
  return { completedCredits: p.completedCredits, inProgressCredits: p.inProgressCredits, requiredCredits: p.totalCredits, percent: p.percent }
}

/** The semester to plan next ("Spring 2027") and the courses planned for it. */
export function getNextSemesterPlan(state: StoreState, now = new Date()): { term: string; courses: PlannedCourse[] } {
  const term = nextSemester(now)
  return { term, courses: state.coursePlan.find((p) => p.term === term)?.courses ?? [] }
}

/** Up to `limit` planned courses for next semester, for "Recommended for Spring 2027". */
export function getRecommendedCourses(state: StoreState, now = new Date(), limit = 3) {
  const { term, courses } = getNextSemesterPlan(state, now)
  return { term, courses: courses.slice(0, limit) }
}

// ---------- Getting started ----------

export interface SetupTask {
  id: 'academic' | 'career' | 'plan'
  label: string
  detail: string
  done: boolean
  href: string
}

export function getGettingStarted(state: StoreState, now = new Date()) {
  const { profile } = state
  const term = nextSemester(now)
  const tasks: SetupTask[] = [
    {
      id: 'academic',
      label: 'Add your academic profile',
      detail: 'Major, catalog year, and graduation term',
      done: !!(profile.major && profile.catalogYear && profile.graduation),
      href: '#/onboarding',
    },
    {
      id: 'career',
      label: 'Set a career goal',
      detail: profile.targetRole ? `Targeting ${profile.targetRole} roles` : 'Pick the kind of role you want',
      done: !!profile.targetRole,
      href: '#/onboarding',
    },
    {
      id: 'plan',
      label: `Plan a course for ${term}`,
      detail: 'Add at least one course in the Course Planner',
      done: getNextSemesterPlan(state, now).courses.length > 0,
      href: '#/planner',
    },
  ]
  const done = tasks.filter((t) => t.done).length
  return { tasks, done, total: tasks.length, percent: Math.round((done / tasks.length) * 100) }
}

// ---------- Applications ----------

/** The columns on the dashboard board, in order. Rejected applications stay in the Job Tracker only. */
export const BOARD_STATUSES = ['Saved', 'Applied', 'Interviewing', 'Offer'] as const satisfies readonly Status[]

export type KeyDateKind = 'apply' | 'interview' | 'offer'

export interface KeyDate {
  kind: KeyDateKind
  /** YYYY-MM-DD */
  date: string
  /** "10 AM", only for interviews */
  time: string
}

/** The one date that matters for an application right now, based on its status. */
export function getKeyDate(app: Application): KeyDate | null {
  if ((app.status === 'Saved' || app.status === 'Applied') && app.deadline) return { kind: 'apply', date: app.deadline, time: '' }
  if (app.status === 'Interviewing' && app.interviewAt) return { kind: 'interview', date: app.interviewAt.slice(0, 10), time: shortTime(app.interviewAt) }
  if (app.status === 'Offer' && app.offerReplyBy) return { kind: 'offer', date: app.offerReplyBy, time: '' }
  return null
}

/** "Apply by Oct 8", "Interview · Oct 15, 10 AM ET", "Offer reply by Oct 13" */
export function keyDateLabel(key: KeyDate): string {
  if (key.kind === 'interview') return `Interview · ${shortDate(key.date)}${key.time ? `, ${key.time} ET` : ''}`
  if (key.kind === 'offer') return `Offer reply by ${shortDate(key.date)}`
  return `Apply by ${shortDate(key.date)}`
}

/** The small line on a board card. Already-applied jobs show when they were applied to. */
export function boardCardDate(app: Application, now = new Date()): string {
  const key = getKeyDate(app)
  if (key && daysUntil(key.date, now) >= 0) return keyDateLabel(key)
  if (app.status === 'Applied') {
    const applied = [...app.timeline].reverse().find((t) => t.status === 'Applied')
    if (applied) return `Applied ${shortDate(applied.date)}`
  }
  if (key) return keyDateLabel(key)
  if (app.status === 'Interviewing') return 'Interview date not set'
  if (app.status === 'Offer') return 'Reply date not set'
  return 'No deadline set'
}

/** "Needs attention" = its key date is today or in the next 7 days. */
export function needsAttention(app: Application, now = new Date()): boolean {
  const key = getKeyDate(app)
  if (!key) return false
  const days = daysUntil(key.date, now)
  return days >= 0 && days <= 7
}

/** Shown on the dashboard board and as the sidebar badge on Job Tracker. */
export function getNeedsAttentionCount(state: StoreState, now = new Date()): number {
  return state.applications.items.filter((a) => needsAttention(a, now)).length
}

export function getBoardColumns(state: StoreState) {
  return BOARD_STATUSES.map((status) => ({ status, apps: state.applications.items.filter((a) => a.status === status) }))
}

// ---------- Deadlines ----------

export interface Deadline {
  id: string
  /** YYYY-MM-DD */
  date: string
  title: string
  subtext: string
  daysLeft: number
  href: string
  /** For sorting two things on the same day: "10 AM" < "2 PM" */
  sortTime: string
}

const KEY_DATE_TITLE: Record<KeyDateKind, (company: string) => string> = {
  apply: (c) => `Apply to ${c}`,
  interview: (c) => `Interview with ${c}`,
  offer: (c) => `Reply to ${c} offer`,
}

/** Application dates and RSVP'd events in the next `days` days (default two weeks), soonest first. */
export function getUpcomingDeadlines(state: StoreState, now = new Date(), days = 14): Deadline[] {
  const inWindow = (date: string) => {
    const d = daysUntil(date, now)
    return d >= 0 && d <= days
  }

  const fromApps: Deadline[] = state.applications.items.flatMap((app) => {
    const key = getKeyDate(app)
    if (!key || !inWindow(key.date)) return []
    return [{
      id: `app-${app.id}`,
      date: key.date,
      title: KEY_DATE_TITLE[key.kind](app.company),
      subtext: key.time ? `${app.role} · ${key.time} ET` : app.role,
      daysLeft: daysUntil(key.date, now),
      href: `#/jobs?app=${encodeURIComponent(app.id)}`,
      sortTime: app.interviewAt?.slice(11) ?? '',
    }]
  })

  const fromEvents: Deadline[] = state.events
    .filter((e) => e.rsvp && inWindow(e.date))
    .map((e) => ({
      id: `event-${e.id}`,
      date: e.date,
      title: e.title,
      subtext: [e.type, e.time].filter(Boolean).join(' · '),
      daysLeft: daysUntil(e.date, now),
      href: '#/events',
      sortTime: '',
    }))

  return [...fromApps, ...fromEvents].sort((a, b) => a.date.localeCompare(b.date) || a.sortTime.localeCompare(b.sortTime))
}

/** "Today", "Tomorrow", "5 days" */
export function daysLeftLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'Today'
  if (daysLeft === 1) return 'Tomorrow'
  return `${daysLeft} days`
}

// ---------- Recommendations ----------

export interface Recommendations {
  skill: { name: string; reason: string } | null
  event: { event: CampusEvent; reason: string } | null
  club: { club: Club; reason: string } | null
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** One skill, one event, and one club picked from the student's goal, saved jobs, and industries. */
export function getRecommendations(state: StoreState, now = new Date()): Recommendations {
  const { profile, skills, events, involvement, applications } = state
  const goal = profile.targetRole

  const skillName = skills.target.find((t) => !skills.has.some((h) => same(h, t)))
  const skill = skillName
    ? { name: skillName, reason: goal ? `Builds toward ${goal} roles` : 'On your list of skills to build' }
    : null

  // Events coming up that the student hasn't RSVP'd to, about a company they're tracking or an industry they chose.
  const tracked = applications.items.filter((a) => a.status !== 'Rejected')
  const today = todayIso(now)
  let event: Recommendations['event'] = null
  for (const e of events.filter((ev) => !ev.rsvp && ev.date >= today).sort((a, b) => a.date.localeCompare(b.date))) {
    const company = tracked.find((a) => e.companies.some((c) => same(c, a.company)))
    if (company) {
      event = { event: e, reason: `Because you're tracking ${company.company}` }
      break
    }
    const industry = profile.industries.find((i) => e.industries.some((ei) => same(ei, i)))
    if (industry) {
      event = { event: e, reason: `Matches your interest in ${industry}` }
      break
    }
  }

  const clubMatch = goal ? involvement.find((c) => !c.joined && c.relatedRoles.some((r) => same(r, goal))) : undefined
  const club = clubMatch ? { club: clubMatch, reason: `Connects to your ${goal} goal` } : null

  return { skill, event, club }
}

// ---------- Events ----------

/** Events from today on, soonest first. */
export function getUpcomingEvents(state: StoreState, now = new Date()): CampusEvent[] {
  const today = todayIso(now)
  return state.events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))
}

/** RSVPs for events in this calendar month. */
export function getRsvpCountThisMonth(state: StoreState, now = new Date()): number {
  const month = todayIso(now).slice(0, 7)
  return state.events.filter((e) => e.rsvp && e.date.startsWith(month)).length
}
