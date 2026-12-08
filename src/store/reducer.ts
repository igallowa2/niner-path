/**
 * Every change to the store goes through this reducer, as an "action" (a plain object
 * that says what happened). Pages never change the state directly.
 */
import { normalizeCode } from '../lib/catalog/progress'
import type { CompletedCourse } from '../lib/catalog/types'
import type { CatalogClub } from '../../shared/clubs'
import type { Application } from '../types'
import type { Club, PlannedCourse, SavedState, StoreState } from './types'

export type Action =
  // Applications (the API call happens first, in StoreProvider; these record the result)
  | { type: 'applications/loading' }
  | { type: 'applications/loaded'; items: Application[] }
  | { type: 'applications/failed'; error: string }
  | { type: 'applications/added'; app: Application }
  | { type: 'applications/updated'; app: Application }
  | { type: 'applications/removed'; id: string }
  // Degree
  | { type: 'degree/addCourse'; course: CompletedCourse }
  | { type: 'degree/updateCourse'; code: string; changes: Partial<Omit<CompletedCourse, 'code'>> }
  | { type: 'degree/removeCourse'; code: string }
  // Course plan
  | { type: 'plan/addCourse'; term: string; course: PlannedCourse }
  | { type: 'plan/removeCourse'; term: string; code: string }
  // Events, skills, involvement
  | { type: 'events/toggleRsvp'; id: string }
  | { type: 'skills/markLearned'; skill: string }
  | { type: 'skills/addTarget'; skill: string }
  | { type: 'involvement/toggleJoined'; id: string }
  | { type: 'clubs/toggleInterest'; interest: string }
  | { type: 'clubs/join'; club: CatalogClub }
  | { type: 'clubs/leave'; id: string }
  // Start over with empty local data (no sample data)
  | { type: 'sample/clear'; skills: string[] }

/** Local data with nothing in it, used by "Remove sample data". */
export function emptySavedState(skills: string[]): SavedState {
  return {
    usingSampleData: false,
    degree: { completedCourses: [] },
    coursePlan: [],
    events: [],
    skills: { has: [...skills], target: [] },
    involvement: [],
    clubInterests: [],
  }
}

/** Real clubs are stored with this id prefix, so they never clash with the sample clubs. */
export const catalogClubId = (id: string) => `engage-${id}`

export function reducer(state: StoreState, action: Action): StoreState {
  switch (action.type) {
    case 'applications/loading':
      return { ...state, applications: { ...state.applications, status: 'loading', error: '' } }
    case 'applications/loaded':
      return { ...state, applications: { status: 'ready', error: '', items: action.items } }
    case 'applications/failed':
      return { ...state, applications: { ...state.applications, status: 'error', error: action.error } }
    case 'applications/added':
      return { ...state, applications: { ...state.applications, items: [action.app, ...state.applications.items] } }
    case 'applications/updated':
      return {
        ...state,
        applications: { ...state.applications, items: state.applications.items.map((a) => (a.id === action.app.id ? action.app : a)) },
      }
    case 'applications/removed':
      return {
        ...state,
        applications: { ...state.applications, items: state.applications.items.filter((a) => a.id !== action.id) },
      }

    case 'degree/addCourse': {
      const code = normalizeCode(action.course.code)
      const others = state.degree.completedCourses.filter((c) => c.code !== code)
      return { ...state, degree: { completedCourses: [...others, { ...action.course, code }] } }
    }
    case 'degree/updateCourse':
      return {
        ...state,
        degree: {
          completedCourses: state.degree.completedCourses.map((c) => (c.code === action.code ? { ...c, ...action.changes } : c)),
        },
      }
    case 'degree/removeCourse':
      return { ...state, degree: { completedCourses: state.degree.completedCourses.filter((c) => c.code !== action.code) } }

    case 'plan/addCourse': {
      const code = normalizeCode(action.course.code)
      const existing = state.coursePlan.find((p) => p.term === action.term)
      const course = { ...action.course, code }
      const coursePlan = existing
        ? state.coursePlan.map((p) =>
            p.term === action.term ? { ...p, courses: [...p.courses.filter((c) => c.code !== code), course] } : p,
          )
        : [...state.coursePlan, { term: action.term, courses: [course] }]
      return { ...state, coursePlan }
    }
    case 'plan/removeCourse':
      return {
        ...state,
        coursePlan: state.coursePlan
          .map((p) => (p.term === action.term ? { ...p, courses: p.courses.filter((c) => c.code !== action.code) } : p))
          .filter((p) => p.courses.length > 0),
      }

    case 'events/toggleRsvp':
      return { ...state, events: state.events.map((e) => (e.id === action.id ? { ...e, rsvp: !e.rsvp } : e)) }

    case 'skills/markLearned': {
      const { has, target } = state.skills
      return {
        ...state,
        skills: { has: has.includes(action.skill) ? has : [...has, action.skill], target: target.filter((s) => s !== action.skill) },
      }
    }
    case 'skills/addTarget': {
      const skill = action.skill.trim()
      const { has, target } = state.skills
      if (!skill || has.includes(skill) || target.includes(skill)) return state
      return { ...state, skills: { has, target: [...target, skill] } }
    }

    case 'involvement/toggleJoined':
      return { ...state, involvement: state.involvement.map((c) => (c.id === action.id ? { ...c, joined: !c.joined } : c)) }

    case 'clubs/toggleInterest': {
      const has = state.clubInterests.includes(action.interest)
      return {
        ...state,
        clubInterests: has ? state.clubInterests.filter((i) => i !== action.interest) : [...state.clubInterests, action.interest],
      }
    }
    case 'clubs/join': {
      const { club } = action
      const id = catalogClubId(club.id)
      const joined: Club = {
        id,
        name: club.name,
        description: club.summary,
        relatedRoles: [],
        joined: true,
        engageUrl: club.engageUrl,
        logoUrl: club.logoUrl,
        interests: club.interests,
      }
      return { ...state, involvement: [...state.involvement.filter((c) => c.id !== id), joined] }
    }
    case 'clubs/leave':
      return { ...state, involvement: state.involvement.filter((c) => c.id !== action.id) }

    case 'sample/clear':
      // Keep the student's own picks (interests and real clubs they joined); clear only the sample data.
      return {
        ...state,
        ...emptySavedState(action.skills),
        clubInterests: state.clubInterests,
        involvement: state.involvement.filter((c) => c.engageUrl),
      }
  }
}
