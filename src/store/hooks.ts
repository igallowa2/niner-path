import { useContext } from 'react'
import type { CompletedCourse } from '../lib/catalog/types'
import { StoreContext, type StoreValue } from './context'

/** The shared store. Every page inside <StoreProvider> (see App.tsx) reads and changes data through this. */
export function useStore(): StoreValue {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside <StoreProvider>.')
  return store
}

/** The student's completed and in-progress courses (the store's degree part). */
export function useCompletedCourses() {
  const { state, dispatch } = useStore()
  return {
    courses: state.degree.completedCourses,
    add: (course: CompletedCourse) => dispatch({ type: 'degree/addCourse', course }),
    update: (code: string, changes: Partial<Omit<CompletedCourse, 'code'>>) => dispatch({ type: 'degree/updateCourse', code, changes }),
    remove: (code: string) => dispatch({ type: 'degree/removeCourse', code }),
  }
}

/** The student's program and course catalog, loaded once and shared by every page. */
export function useDegreeProgram() {
  return useStore().degreeProgram
}
