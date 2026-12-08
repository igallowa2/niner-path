/**
 * Campus events from two UNC Charlotte sites, in one shape:
 * - "engage": student organization events from NinerEngage (server/engageEvents.ts)
 * - "campus": university events from Campus Events, a Localist site (server/localist.ts)
 * Shared by the server (GET /api/events) and the React app.
 */

export type EventSource = 'engage' | 'campus'

/** One set of filter categories for both sites. */
export const EVENT_CATEGORIES = [
  'Career & Professional',
  'Info Sessions',
  'Learning & Lectures',
  'Social',
  'Service',
  'Arts & Performances',
  'Sports & Fitness',
  'Faith',
  'Cultural',
  'Club Meetings',
  'Academic Dates',
] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export interface CampusEventItem {
  /** Unique across both sites: "engage-13001581" or "campus-<instance id>". */
  id: string
  source: EventSource
  title: string
  /** Plain text, about 300 characters at most. */
  description: string
  location: string
  /** ISO date-times with a time zone. Show them in America/New_York. */
  startsOn: string
  /** '' when the site doesn't give an end time. */
  endsOn: string
  allDay: boolean
  /** The club or department hosting it ('' if unknown). */
  hostName: string
  /** NinerEngage organization id (same ids as GET /api/clubs), '' for Campus Events. */
  hostId: string
  /** Short label: "Learning", "Business", "Professional Development", ... ('' if none). */
  theme: string
  categories: EventCategory[]
  /** "Free Food", "Free Stuff", "Credit", "Free" */
  perks: string[]
  imageUrl: string
  /** The event's NinerEngage page ('' if it only came from Campus Events). */
  engageUrl: string
  /** The event's Campus Events page ('' if it only came from NinerEngage). */
  campusUrl: string
  /** RSVPs on NinerEngage, null for Campus Events. */
  rsvpCount: number | null
  experience: 'inperson' | 'virtual' | 'hybrid'
  /** Link to join online ('' if none). */
  streamUrl: string
}

/** ok = fresh, stale = NinerEngage/Campus Events is down so this is an older copy, unavailable = nothing to show. */
export type SourceStatus = 'ok' | 'stale' | 'unavailable'

export interface EventsResponse {
  /** Both sites merged, sorted by start time. */
  events: CampusEventItem[]
  sources: Record<EventSource, SourceStatus>
}

// ---------- Mapping each site's labels onto EVENT_CATEGORIES ----------

/** NinerEngage "theme" -> a friendly label. */
export const ENGAGE_THEME_LABELS: Record<string, string> = {
  Social: 'Social',
  ThoughtfulLearning: 'Learning',
  Athletics: 'Athletics',
  Spirituality: 'Spirituality',
  GroupBusiness: 'Business',
  Cultural: 'Cultural',
  Arts: 'Arts',
  CommunityService: 'Service',
}

const ENGAGE_THEME_CATEGORIES: Record<string, EventCategory[]> = {
  Social: ['Social'],
  ThoughtfulLearning: ['Learning & Lectures'],
  Athletics: ['Sports & Fitness'],
  Spirituality: ['Faith'],
  GroupBusiness: ['Club Meetings'],
  Cultural: ['Cultural'],
  Arts: ['Arts & Performances'],
  CommunityService: ['Service'],
}

/** Campus Events (Localist) event type names -> categories. Matched on names, not ids. */
const LOCALIST_TYPE_CATEGORIES: Record<string, EventCategory[]> = {
  'Professional Development': ['Career & Professional'],
  'Information Session': ['Info Sessions'],
  'Conferences & Workshops': ['Learning & Lectures'],
  'Lectures & Presentations': ['Learning & Lectures'],
  Social: ['Social'],
  'Volunteer & Service': ['Service'],
  Fundraiser: ['Service'],
  'Performances & Concerts': ['Arts & Performances'],
  'Gallery Exhibit': ['Arts & Performances'],
  'Recreation & Fitness': ['Sports & Fitness'],
  'Student Organization Meeting': ['Club Meetings'],
  'Academic Calendar': ['Academic Dates'],
}

/** Words in the title (or NinerEngage category names) that add a category. Whole words, case doesn't matter. */
const KEYWORD_CATEGORIES: [EventCategory, RegExp][] = [
  ['Career & Professional', /\b(career|careers|resume|résumé|internships?|networking|recruit(ing|ment)?|job fair|interview(s|ing)?|linkedin|professional development|headshots?)\b/i],
  ['Info Sessions', /\b(info session|information session|info sessions|interest meeting)\b/i],
  ['Learning & Lectures', /\b(lecture|seminar|workshop|talk|panel|symposium|colloquium|dissertation|defense|webinar)\b/i],
  ['Service', /\b(volunteer(ing)?|service|donations?|food drive|toy drive|fundraiser)\b/i],
  ['Faith', /\b(worship|bible|prayer|church|mass|ministry|faith|jummah)\b/i],
  ['Cultural', /\b(cultural|culture|heritage|diwali|lunar new year|kwanzaa|hispanic|latinx|black history|multicultural)\b/i],
  ['Sports & Fitness', /\b(yoga|fitness|tournament|5k|game day|intramurals?)\b/i],
  ['Club Meetings', /\b(general body meeting|gbm|chapter meeting|club meeting)\b/i],
]

function addKeywordCategories(text: string, into: Set<EventCategory>) {
  for (const [category, pattern] of KEYWORD_CATEGORIES) if (pattern.test(text)) into.add(category)
}

const ordered = (set: Set<EventCategory>) => EVENT_CATEGORIES.filter((c) => set.has(c))

export function engageCategories(theme: string, categoryNames: string[], title: string): EventCategory[] {
  const set = new Set<EventCategory>(ENGAGE_THEME_CATEGORIES[theme] ?? [])
  addKeywordCategories([title, ...categoryNames].join(' | '), set)
  return ordered(set)
}

export function localistCategories(eventTypes: string[], tags: string[], title: string): EventCategory[] {
  const set = new Set<EventCategory>()
  for (const type of eventTypes) for (const c of LOCALIST_TYPE_CATEGORIES[type.trim()] ?? []) set.add(c)
  addKeywordCategories([title, ...tags].join(' | '), set)
  return ordered(set)
}
