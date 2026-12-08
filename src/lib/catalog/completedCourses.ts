/**
 * The student's completed and in-progress courses.
 *
 * The app keeps them in the shared store now (src/store, the `degree` part; use
 * useCompletedCourses from src/store/hooks.ts). This file reads the older
 * `niner-path.completedCourses` key so courses saved before the store existed are kept.
 */
import { normalizeCode } from './progress'
import type { CompletedCourse, LetterGrade } from './types'

export const COMPLETED_COURSES_KEY = 'niner-path.completedCourses'

const GRADES: LetterGrade[] = ['A', 'B', 'C', 'D', 'F', 'P', 'S', 'U', 'W', 'I']
export const GRADE_OPTIONS = GRADES

function isCompletedCourse(v: unknown): v is CompletedCourse {
  const c = v as CompletedCourse | null
  return (
    !!c &&
    typeof c.code === 'string' &&
    (c.status === 'completed' || c.status === 'in-progress') &&
    (c.grade === undefined || GRADES.includes(c.grade)) &&
    (c.term === undefined || typeof c.term === 'string')
  )
}

/** Reads saved courses. Returns [] if storage is blocked, empty, or holds bad data. */
export function loadCompletedCourses(): CompletedCourse[] {
  try {
    const raw = localStorage.getItem(COMPLETED_COURSES_KEY)
    const value: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(value) ? value.filter(isCompletedCourse).map((c) => ({ ...c, code: normalizeCode(c.code) })) : []
  } catch {
    return []
  }
}
