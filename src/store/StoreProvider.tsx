/**
 * The shared store: one React context plus a reducer (./reducer.ts).
 *
 * Where each part comes from:
 * - profile: the onboarding answers (src/lib/onboarding.ts), read when the app opens.
 * - applications: the database, through the API (src/lib/storage.ts). Changes are saved on
 *   the server first, then copied into the store, so every page sees them right away.
 * - profileSections: My Profile (experience, education, ... and profile skills), from the database
 *   through the API (src/lib/profileApi.ts). Saved on the server first, then copied in, like applications.
 * - events: NinerEngage + Campus Events, through the API (src/lib/events.ts). Only the ids of
 *   events marked "Going" are saved.
 * - degree, coursePlan, goingEventIds, skills, involvement: saved in this browser (localStorage).
 *   The first time, they're filled from ./mockData.ts so the app isn't empty.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { COMPLETED_COURSES_KEY, loadCompletedCourses } from '../lib/catalog/completedCourses'
import { useDegreeProgram } from '../lib/catalog/data'
import { loadEvents } from '../lib/events'
import { loadOnboarding } from '../lib/onboarding'
import { getProfile } from '../lib/profile'
import { addProfileSkills, deleteProfileItem, deleteProfileSkill, loadProfileData, saveProfileItem } from '../lib/profileApi'
import { EMPTY_PROFILE_DATA, type SectionInputs, type SectionKey, type SkillSource } from '../../shared/profile'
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
    if (isSavedState(value)) {
      // Older saved data may be missing newer parts (and may have sample events, which are dropped).
      const old = value as SavedState & { events?: unknown }
      return {
        degree: old.degree,
        coursePlan: old.coursePlan,
        skills: old.skills,
        involvement: old.involvement,
        usingSampleData: old.usingSampleData,
        clubInterests: Array.isArray(old.clubInterests) ? old.clubInterests : [],
        goingEventIds: Array.isArray(old.goingEventIds) ? old.goingEventIds : [],
      }
    }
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
  return sampleData ? createSampleState(profile.skills) : emptySavedState(profile.skills)
}

function init(sampleData: boolean): StoreState {
  const profile = loadProfile()
  return {
    profile,
    applications: { status: 'loading', error: '', items: [] },
    events: { status: 'loading', error: '', items: [], sources: { engage: 'unavailable', campus: 'unavailable' } },
    profileSections: { status: 'loading', error: '', data: EMPTY_PROFILE_DATA },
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
  const { degree, coursePlan, goingEventIds, skills, involvement, clubInterests, usingSampleData } = state
  useEffect(() => {
    const saved: SavedState = { degree, coursePlan, goingEventIds, skills, involvement, clubInterests, usingSampleData }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(saved))
    } catch {
      // Storage blocked (e.g. private browsing): the data still works until the page closes.
    }
  }, [degree, coursePlan, goingEventIds, skills, involvement, clubInterests, usingSampleData])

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

  // Load campus events the same way.
  const latestEventsRequest = useRef(0)
  const loadEventList = useCallback(() => {
    const id = ++latestEventsRequest.current
    loadEvents()
      .then((data) => { if (id === latestEventsRequest.current) dispatch({ type: 'events/loaded', data }) })
      .catch((err) => { if (id === latestEventsRequest.current) dispatch({ type: 'events/failed', error: errorText(err) }) })
  }, [])
  useEffect(() => {
    loadEventList()
    const requests = latestEventsRequest
    return () => { requests.current++ }
  }, [loadEventList])

  // And My Profile.
  const latestProfileRequest = useRef(0)
  const loadProfileSections = useCallback(() => {
    const id = ++latestProfileRequest.current
    loadProfileData()
      .then((data) => { if (id === latestProfileRequest.current) dispatch({ type: 'profile/loaded', data }) })
      .catch((err) => { if (id === latestProfileRequest.current) dispatch({ type: 'profile/failed', error: errorText(err) }) })
  }, [])
  useEffect(() => {
    loadProfileSections()
    const requests = latestProfileRequest
    return () => { requests.current++ }
  }, [loadProfileSections])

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
      reloadEvents() {
        dispatch({ type: 'events/loading' })
        loadEventList()
      },
      reloadApplications() {
        dispatch({ type: 'applications/loading' })
        loadApps()
      },
      async saveProfileItem<K extends SectionKey>(section: K, values: SectionInputs[K], id?: string) {
        const item = await saveProfileItem(section, values, id)
        dispatch({ type: 'profile/itemSaved', section, item })
        return item
      },
      async deleteProfileItem(section: SectionKey, id: string) {
        await deleteProfileItem(section, id)
        dispatch({ type: 'profile/itemDeleted', section, id })
      },
      async addProfileSkills(names: string[], source: SkillSource) {
        const skills = await addProfileSkills(names, source)
        dispatch({ type: 'profile/skillsAdded', skills })
        return skills
      },
      async deleteProfileSkill(id: string) {
        await deleteProfileSkill(id)
        dispatch({ type: 'profile/skillDeleted', id })
      },
      reloadProfile() {
        dispatch({ type: 'profile/loading' })
        loadProfileSections()
      },
    }),
    [state, now, degreeProgram, loadApps, loadEventList, loadProfileSections],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
