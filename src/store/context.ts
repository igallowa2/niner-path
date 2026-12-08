import { createContext, type Dispatch } from 'react'
import type { useDegreeProgram } from '../lib/catalog/data'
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
}

export const StoreContext = createContext<StoreValue | null>(null)
