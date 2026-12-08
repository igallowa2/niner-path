/**
 * The shape of the shared app store (src/store/StoreProvider.tsx).
 * Every page reads the same data from here, so a change on one page shows up on the others.
 */
import type { CompletedCourse } from '../lib/catalog/types'
import type { StudentProfile } from '../lib/profile'
import type { CampusEventItem, EventSource, SourceStatus } from '../../shared/events'
import type { ProfileData } from '../../shared/profile'
import type { Application } from '../types'

/** The student's onboarding answers that the dashboard uses. Read-only here: edit them in onboarding. */
export interface ProfileSlice extends StudentProfile {
  /** "Sam" (preferred name if given). Same as firstName, kept for readability. */
  preferredName: string
  skills: string[]
  industries: string[]
}

export interface DegreeSlice {
  /**
   * Courses the student has finished or is taking. Credits come from the catalog
   * (see getDegreeProgress in ./selectors.ts), so they always match the official numbers.
   */
  completedCourses: CompletedCourse[]
}

/** One course the student plans to take. Title and credits are copied from the catalog when added. */
export interface PlannedCourse {
  code: string
  /** '' when the course isn't in our catalog data yet. */
  title: string
  credits: number | null
}

export interface SemesterPlan {
  /** "Spring 2027", same names as src/data/catalog/term-offerings.json */
  term: string
  courses: PlannedCourse[]
}

/** Applications live in the database. The store keeps the latest copy from the API. */
export interface ApplicationsSlice {
  status: 'loading' | 'ready' | 'error'
  error: string
  items: Application[]
}

/**
 * A campus event from NinerEngage (student orgs) or Campus Events (the university), merged by
 * the server (GET /api/events). Times are ISO strings; show them in America/New_York.
 */
export type CampusEvent = CampusEventItem

/** Events live on NinerEngage and Campus Events. The store keeps the latest copy from our API. */
export interface EventsSlice {
  status: 'loading' | 'ready' | 'error'
  error: string
  items: CampusEvent[]
  /** Which site loaded ("stale" = an older copy because the site is down). */
  sources: Record<EventSource, SourceStatus>
}

/** My Profile (experience, education, ... and profile skills) lives in the database. The store keeps the latest copy. */
export interface ProfileSectionsSlice {
  status: 'loading' | 'ready' | 'error'
  error: string
  data: ProfileData
}

export interface SkillsSlice {
  /** Skills the student already has (starts from their onboarding answers). */
  has: string[]
  /** Skills they want to build next. */
  target: string[]
}

export interface Club {
  id: string
  name: string
  description: string
  /** Career goals this club helps with, e.g. "Data Analyst". */
  relatedRoles: string[]
  joined: boolean
  /** Set for real clubs joined from NinerEngage (the Get Involved page). */
  engageUrl?: string
  logoUrl?: string
  /** Interest groups from shared/clubs.ts */
  interests?: string[]
}

export interface StoreState {
  profile: ProfileSlice
  degree: DegreeSlice
  coursePlan: SemesterPlan[]
  applications: ApplicationsSlice
  events: EventsSlice
  /** My Profile sections and profile skills, from the API. */
  profileSections: ProfileSectionsSlice
  /** Ids of events the student marked "Going". Saved in Niner Path only, not an RSVP on NinerEngage. */
  goingEventIds: string[]
  skills: SkillsSlice
  involvement: Club[]
  /** Interest groups the student picked on Get Involved ("Business & Finance", ...). */
  clubInterests: string[]
  /** true while the local slices still hold the sample data from mockData.ts. */
  usingSampleData: boolean
}

/** The parts of the store saved in localStorage (profile comes from onboarding, applications from the API). */
export type SavedState = Pick<StoreState, 'degree' | 'coursePlan' | 'goingEventIds' | 'skills' | 'involvement' | 'clubInterests' | 'usingSampleData'>
