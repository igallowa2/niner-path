/**
 * The shared store: one React context plus a reducer (./reducer.ts).
 *
 * Where each part comes from:
 * - profile: the onboarding answers (src/lib/onboarding.ts), read when the app opens.
 * - applications: the database, through the API (src/lib/storage.ts). Changes are saved on
 *   the server first, then copied into the store, so every page sees them right away.
 * - degree, coursePlan, events, skills, involvement: saved in this browser (localStorage).
 *   The first time, they're filled from ./mockData.ts so the app isn't empty.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { COMPLETED_COURSES_KEY, loadCompletedCourses } from '../lib/catalog/completedCourses'
import { useDegreeProgram } from '../lib/catalog/data'
import { todayIso } from '../lib/date'
import { loadOnboarding } from '../lib/onboarding'
import { getProfile } from '../lib/profile'
import {
  appendApplication,
  deleteApplication,
  loadApplications,
  updateApplicationStatus,
} from '../lib/storage'
import type { ApplicationInput, Status } from '../types'
import { StoreContext, type StoreValue } from './context'
import { createSampleState } from './mockData'
import { emptySavedState, reducer } from './reducer'
import type { ProfileSlice, SavedState, StoreState } from './types'

export const STORE_KEY = 'niner-path.store'

function loadProfile(): ProfileSlice {
  const profile = getProfile()
  const answers = loadOnboarding()
  return {
    ...profile,
    preferredName: profile.firstName,
    skills: answers?.skills ?? [],
    industries: answers?.industries ?? [],
  }
}

function isSavedState(v: unknown): v is SavedState {
  const s = v as SavedState | null
  return (
    !!s &&
    Array.isArray(s.degree?.completedCourses) &&
    Array.isArray(s.coursePlan) &&
    Array.isArray(s.events) &&
    Array.isArray(s.skills?.has) &&
    Array.isArray(s.skills?.target) &&
    Array.isArray(s.involvement)
  )
}

/** Saved data if there is any. Otherwise sample data (or empty data when `sampleData` is false). */
function loadSavedState(profile: ProfileSlice, sampleData: boolean): SavedState {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    const value: unknown = raw ? JSON.parse(raw) : null
    // Data saved before clubInterests existed doesn't have it: start it empty.
    if (isSavedState(value)) return { ...value, clubInterests: Array.isArray(value.clubInterests) ? value.clubInterests : [] }
  } catch {
    // Blocked or broken storage: fall through and start fresh.
  }
  // Courses saved on My Degree before the store existed: keep them and skip the sample data.
  const hadCourses = (() => {
    try {
      return localStorage.getItem(COMPLETED_COURSES_KEY) !== null
    } catch {
      return false
    }
  })()
  if (hadCourses) return { ...emptySavedState(profile.skills), degree: { completedCourses: loadCompletedCourses() } }
  return sampleData ? createSampleState(todayIso(), profile.skills) : emptySavedState(profile.skills)
}

function init(sampleData: boolean): StoreState {
  const profile = loadProfile()
  return {
    profile,
    applications: { status: 'loading', error: '', items: [] },
    ...loadSavedState(profile, sampleData),
  }
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.'
}

interface Props {
  children: ReactNode
  /** Fill an empty store with sample data. Tests turn this off. */
  sampleData?: boolean
}

export function StoreProvider({ children, sampleData = true }: Props) {
  const [state, dispatch] = useReducer(reducer, sampleData, init)
  // One "today" for the whole app while it's open, so every card counts days the same way.
  const [now] = useState(() => new Date())
  const degreeProgram = useDegreeProgram()

  // Save the local parts whenever they change.
  const { degree, coursePlan, events, skills, involvement, clubInterests, usingSampleData } = state
  useEffect(() => {
    const saved: SavedState = { degree, coursePlan, events, skills, involvement, clubInterests, usingSampleData }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(saved))
    } catch {
      // Storage blocked (e.g. private browsing): the data still works until the page closes.
    }
  }, [degree, coursePlan, events, skills, involvement, clubInterests, usingSampleData])

  // Load applications from the database when the app opens (and on "Try again").
  // Only the newest request counts, so a slow old reply can't overwrite a newer one.
  const latestRequest = useRef(0)
  const loadApps = useCallback(() => {
    const id = ++latestRequest.current
    loadApplications()
      .then((items) => { if (id === latestRequest.current) dispatch({ type: 'applications/loaded', items }) })
      .catch((err) => { if (id === latestRequest.current) dispatch({ type: 'applications/failed', error: errorText(err) }) })
  }, [])
  useEffect(() => {
    loadApps()
    const requests = latestRequest
    return () => { requests.current++ } // ignore the reply if the app closed first
  }, [loadApps])

  const value = useMemo<StoreValue>(
    () => ({
      state,
      dispatch,
      now,
      degreeProgram,
      async addApplication(input: ApplicationInput) {
        const app = await appendApplication(input)
        dispatch({ type: 'applications/added', app })
        return app
      },
      async changeApplicationStatus(id: string, status: Status) {
        const app = await updateApplicationStatus(id, status)
        dispatch({ type: 'applications/updated', app })
        return app
      },
      async removeApplication(id: string) {
        await deleteApplication(id)
        dispatch({ type: 'applications/removed', id })
      },
      reloadApplications() {
        dispatch({ type: 'applications/loading' })
        loadApps()
      },
    }),
    [state, now, degreeProgram, loadApps],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
