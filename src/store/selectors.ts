/**
 * Selectors: small functions that work out what a page shows from the store's data.
 * Components call these instead of doing their own math, so the dashboard, the sidebar
 * badge, and the other pages always agree.
 */
import type { DegreeData } from '../lib/catalog/data'
import { bestRecords, getDegreeProgress as degreeProgressFromCatalog, isPassing, type CourseIndex } from '../lib/catalog/progress'
import type { EventCategory } from '../../shared/events'
import { daysUntil, nextSemester, shortDate, shortTime } from '../lib/date'
import { campusClock24, campusDay, daysBetween, eventTimeLabel, notOver } from '../lib/eventTime'
import { catalogClubId } from './reducer'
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

/** The loaded course catalog, or an empty one while it's loading or failed. */
export function catalogOf(degree: DegreeData): CourseIndex {
  return degree.status === 'ready' ? degree.catalog : {}
}

// ---------- Skills ----------

export interface CourseSkill {
  skill: string
  /** Course codes the skill comes from, e.g. ["ECON 2101", "ECON 3112"]. */
  courses: string[]
}

/**
 * Skills from the student's completed, passing courses (no grade entered counts as passing).
 * Worked out each time instead of saved, so removing a course or marking it in progress
 * takes its skills away. Sorted by skill name.
 */
export function skillsFromCourses(state: StoreState, catalog: CourseIndex): CourseSkill[] {
  const bySkill = new Map<string, string[]>()
  for (const record of bestRecords(state.degree.completedCourses).values()) {
    if (record.status !== 'completed' || !isPassing(record.grade)) continue
    for (const skill of catalog[record.code]?.skills ?? []) {
      const codes = bySkill.get(skill) ?? []
      if (!codes.includes(record.code)) codes.push(record.code)
      bySkill.set(skill, codes)
    }
  }
  return [...bySkill]
    .map(([skill, courses]) => ({ skill, courses: courses.sort() }))
    .sort((a, b) => a.skill.localeCompare(b.skill))
}

/** Where a skill came from, in the order the profile's Skills section lists the groups. */
export type SkillGroup = 'manual' | 'resume' | 'items' | 'courses'

export interface SkillEntry {
  name: string
  /** The first group the skill came from (each skill is listed once). */
  group: SkillGroup
  /** Every place it came from, for "Econometrics · UNC Charlotte": "Added by you", "Your resume", item names, course codes. */
  sources: string[]
  /** Set when the skill is in the local "has" list (onboarding answers, "I have this now"). */
  localName?: string
  /** Profile skills (database) with this name, so it can be removed. */
  profileSkillIds: string[]
}

/** How an item is named in a skill's sources: "Data Analyst Intern at Truist", "UNC Charlotte", ... */
function itemSources(state: StoreState): { label: string; skills: string[] }[] {
  const { experience, education, certifications, projects } = state.profileSections.data
  return [
    ...experience.map((e) => ({ label: `${e.title} at ${e.organization}`, skills: e.skills })),
    ...education.map((e) => ({ label: e.school, skills: e.skills })),
    ...certifications.map((c) => ({ label: c.name, skills: c.skills })),
    ...projects.map((p) => ({ label: p.name, skills: p.skills })),
  ]
}

/**
 * Every skill the student has, once each (ignoring case), with where it came from:
 * added by you (onboarding, "I have this now", or added on My Profile), your resume,
 * your experience/education/certifications/projects, and your completed courses.
 * This is the one list the app uses to decide what the student "has".
 */
export function getSkillInventory(state: StoreState, catalog: CourseIndex): SkillEntry[] {
  const entries: SkillEntry[] = []
  const add = (name: string, group: SkillGroup, source: string, extra: Partial<SkillEntry> = {}) => {
    const clean = name.trim()
    if (!clean) return
    let entry = entries.find((e) => same(e.name, clean))
    if (!entry) {
      entry = { name: clean, group, sources: [], profileSkillIds: [] }
      entries.push(entry)
    }
    if (!entry.sources.includes(source)) entry.sources.push(source)
    if (extra.localName) entry.localName = extra.localName
    if (extra.profileSkillIds) entry.profileSkillIds.push(...extra.profileSkillIds)
  }

  const profileSkills = state.profileSections.data.skills
  for (const name of state.skills.has) add(name, 'manual', 'Added by you', { localName: name })
  for (const s of profileSkills.filter((p) => p.source !== 'resume')) add(s.name, 'manual', 'Added by you', { profileSkillIds: [s.id] })
  for (const s of profileSkills.filter((p) => p.source === 'resume')) add(s.name, 'resume', 'Your resume', { profileSkillIds: [s.id] })
  for (const item of itemSources(state)) for (const name of item.skills) add(name, 'items', item.label)
  for (const { skill, courses } of skillsFromCourses(state, catalog)) for (const code of courses) add(skill, 'courses', code)
  return entries
}

/** Every skill the student has (names only). See getSkillInventory. */
export function allSkillsHave(state: StoreState, catalog: CourseIndex): string[] {
  return getSkillInventory(state, catalog).map((e) => e.name)
}

/** true if the student has this skill (ignoring case). */
export function hasSkill(have: string[], name: string): boolean {
  return have.some((h) => same(h, name))
}

/** Skills on the "to build" list that the student doesn't have yet (from either source). */
export function getSkillsToBuild(state: StoreState, catalog: CourseIndex): string[] {
  const have = allSkillsHave(state, catalog)
  return state.skills.target.filter((t) => !have.some((h) => same(h, t)))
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

  // Events the student marked "Going", by their day in Charlotte.
  const today = campusDay(now)
  const fromEvents: Deadline[] = getGoingEvents(state, now).flatMap((e) => {
    const date = campusDay(e.startsOn)
    const daysLeft = daysBetween(today, date)
    if (daysLeft < 0 || daysLeft > days) return []
    return [{
      id: `event-${e.id}`,
      date,
      title: e.title,
      subtext: [e.theme || e.categories[0], eventTimeLabel(e)].filter(Boolean).join(' · '),
      daysLeft,
      href: '#/events',
      sortTime: e.allDay ? '' : campusClock24(e.startsOn),
    }]
  })

  return [...fromApps, ...fromEvents].sort((a, b) => a.date.localeCompare(b.date) || a.sortTime.localeCompare(b.sortTime))
}

/** "Today", "Tomorrow", "5 days" */
export function daysLeftLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'Today'
  if (daysLeft === 1) return 'Tomorrow'
  return `${daysLeft} days`
}

// ---------- Events ----------

/** Get Involved interest groups -> the event categories they care about. */
const INTEREST_EVENT_CATEGORIES: Record<string, EventCategory[]> = {
  'Business & Finance': ['Career & Professional', 'Info Sessions'],
  'Computer Science & Tech': ['Learning & Lectures', 'Career & Professional'],
  Engineering: ['Learning & Lectures', 'Career & Professional'],
  'Science & Research': ['Learning & Lectures'],
  'Health & Pre-Med': ['Learning & Lectures'],
  'Law/Politics & Advocacy': ['Learning & Lectures'],
  'Arts & Design': ['Arts & Performances'],
  'Music/Dance & Theater': ['Arts & Performances'],
  'Media & Writing': ['Arts & Performances'],
  'Culture & Identity': ['Cultural'],
  'Community & Social': ['Social'],
  'Volunteer & Service': ['Service'],
  'Faith & Spirituality': ['Faith'],
  'Greek Life': ['Social'],
  'Sports & Fitness': ['Sports & Fitness'],
  'Gaming & Hobbies': ['Social'],
  Education: ['Learning & Lectures'],
  'Graduate Students': ['Learning & Lectures'],
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function isGoing(state: StoreState, event: CampusEvent): boolean {
  return state.goingEventIds.includes(event.id)
}

/** Events that haven't ended, soonest first. */
export function getUpcomingEvents(state: StoreState, now = new Date()): CampusEvent[] {
  return state.events.items
    .filter((e) => notOver(e, now))
    .sort((a, b) => Date.parse(a.startsOn) - Date.parse(b.startsOn))
}

export function getGoingEvents(state: StoreState, now = new Date()): CampusEvent[] {
  return getUpcomingEvents(state, now).filter((e) => isGoing(state, e))
}

/** The joined club hosting this event, matched by NinerEngage id, then by name. */
export function joinedHost(state: StoreState, event: CampusEvent): Club | undefined {
  const joined = state.involvement.filter((c) => c.joined)
  return (
    (event.hostId ? joined.find((c) => c.id === catalogClubId(event.hostId)) : undefined) ??
    (event.hostName ? joined.find((c) => same(c.name, event.hostName)) : undefined)
  )
}

/** The first Get Involved interest that this event fits, if any. */
export function matchingInterest(state: StoreState, event: CampusEvent): string | undefined {
  return state.clubInterests.find((i) => (INTEREST_EVENT_CATEGORIES[i] ?? []).some((c) => event.categories.includes(c)))
}

/** A company the student is tracking that this event mentions, if any. */
function trackedCompany(state: StoreState, event: CampusEvent): string | undefined {
  const text = `${event.title} ${event.hostName} ${event.description}`.toLowerCase()
  return state.applications.items
    .filter((a) => a.status !== 'Rejected')
    .map((a) => a.company)
    .find((company) => company.trim() && text.includes(company.trim().toLowerCase()))
}

/** Why this event might suit the student, or '' if nothing stands out. Best reasons first. */
export function eventReason(state: StoreState, event: CampusEvent): string {
  const club = joinedHost(state, event)
  if (club) return `Hosted by ${club.name}, a club you joined`
  const company = trackedCompany(state, event)
  if (company) return `Because you're tracking ${company}`
  const interest = matchingInterest(state, event)
  if (interest) return `Matches your interest in ${interest}`
  const industry = state.profile.industries.find((i) => i.trim() && event.title.toLowerCase().includes(i.trim().toLowerCase()))
  if (industry) return `Matches your interest in ${industry}`
  if (event.categories.includes('Career & Professional') && state.profile.targetRole) return `Career event for your ${state.profile.targetRole} goal`
  return ''
}

function eventScore(state: StoreState, event: CampusEvent): number {
  if (joinedHost(state, event)) return 4
  if (trackedCompany(state, event)) return 3
  if (matchingInterest(state, event)) return 2
  return eventReason(state, event) ? 1 : 0
}

/**
 * A few events for the dashboard in the next two weeks: ones you're going to, then ones hosted by
 * clubs you joined, then ones that match your interests, then the soonest. Academic calendar dates are skipped.
 */
export function getFeaturedEvents(state: StoreState, now = new Date(), limit = 3): CampusEvent[] {
  const today = campusDay(now)
  return getUpcomingEvents(state, now)
    .filter((e) => daysBetween(today, campusDay(e.startsOn)) <= 14)
    .filter((e) => isGoing(state, e) || !e.categories.includes('Academic Dates'))
    .map((e, order) => ({ e, order, score: (isGoing(state, e) ? 10 : 0) + eventScore(state, e) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(({ e }) => e)
}

/** Events marked "Going" this calendar month (Charlotte time). */
export function getRsvpCountThisMonth(state: StoreState, now = new Date()): number {
  const month = campusDay(now).slice(0, 7)
  return getGoingEvents(state, now).filter((e) => campusDay(e.startsOn).startsWith(month)).length
}

// ---------- Recommendations ----------

export interface Recommendations {
  skill: { name: string; reason: string } | null
  event: { event: CampusEvent; reason: string } | null
  club: { club: Club; reason: string } | null
}

/**
 * One skill, one event, and one club picked from the student's goal, clubs, interests, and saved jobs.
 * Pass the course catalog so skills from completed courses count as skills the student has.
 */
export function getRecommendations(state: StoreState, now = new Date(), catalog: CourseIndex = {}): Recommendations {
  const { profile, involvement } = state
  const goal = profile.targetRole

  const skillName = getSkillsToBuild(state, catalog)[0]
  const skill = skillName
    ? { name: skillName, reason: goal ? `Builds toward ${goal} roles` : 'On your list of skills to build' }
    : null

  // The best-matching event in the next two weeks that the student isn't already going to.
  const today = campusDay(now)
  const best = getUpcomingEvents(state, now)
    .filter((e) => !isGoing(state, e) && !e.categories.includes('Academic Dates') && daysBetween(today, campusDay(e.startsOn)) <= 14)
    .map((e, order) => ({ e, order, score: eventScore(state, e) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)[0]
  const event = best ? { event: best.e, reason: eventReason(state, best.e) } : null

  const clubMatch = goal ? involvement.find((c) => !c.joined && c.relatedRoles.some((r) => same(r, goal))) : undefined
  const club = clubMatch ? { club: clubMatch, reason: `Connects to your ${goal} goal` } : null

  return { skill, event, club }
}
