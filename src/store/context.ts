import { createContext, type Dispatch } from 'react'
import type { useDegreeProgram } from '../lib/catalog/data'
import type { ProfileSkill, SectionInputs, SectionItem, SectionKey, SkillSource } from '../../shared/profile'
import type { Application, ApplicationInput, Status } from '../types'
import type { Action } from './reducer'
import type { StoreState } from './types'

export interface StoreValue {
  state: StoreState
  dispatch: Dispatch<Action>
  /** Today, fixed when the app opens. Pass it to the selectors. */
  now: Date
  /** The student's program and course catalog from the API, shared by every page. */
  degreeProgram: ReturnType<typeof useDegreeProgram>
  /** Application changes go to the server first, then into the store. These throw if the server says no. */
  addApplication: (input: ApplicationInput) => Promise<Application>
  changeApplicationStatus: (id: string, status: Status) => Promise<Application>
  removeApplication: (id: string) => Promise<void>
  reloadApplications: () => void
  reloadEvents: () => void
  /** My Profile changes go to the server first, then into the store. These throw if the server says no. */
  saveProfileItem: <K extends SectionKey>(section: K, values: SectionInputs[K], id?: string) => Promise<SectionItem<K>>
  deleteProfileItem: (section: SectionKey, id: string) => Promise<void>
  /** Returns only the skills that weren't already on the profile. */
  addProfileSkills: (names: string[], source: SkillSource) => Promise<ProfileSkill[]>
  deleteProfileSkill: (id: string) => Promise<void>
  reloadProfile: () => void
}

export const StoreContext = createContext<StoreValue | null>(null)
