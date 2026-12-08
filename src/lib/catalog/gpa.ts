/**
 * An estimated GPA from the student's courses, on UNC Charlotte's undergraduate scale
 * (A=4, B=3, C=2, D=1, F=0, no plus/minus).
 *
 * This is an estimate: if a course was taken more than once, only the most recent graded
 * attempt counts. UNC Charlotte's real grade replacement rules have limits, so the official
 * GPA can differ.
 */
import { creditsOf, normalizeCode, type CourseIndex } from './progress'
import type { CompletedCourse, LetterGrade } from './types'

const GRADE_POINTS: Partial<Record<LetterGrade, number>> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

export interface GpaResult {
  /** Rounded to 2 decimals. null when no course has an A-F grade yet. */
  gpa: number | null
  /** Credit hours that count toward the GPA. */
  credits: number
  /** How many courses count toward the GPA. */
  courses: number
}

/** True for a completed course with an A-F grade. P, S, U, W, I and no grade don't count. */
export function countsTowardGpa(course: CompletedCourse): boolean {
  return course.status === 'completed' && course.grade !== undefined && GRADE_POINTS[course.grade] !== undefined
}

const SEASON_ORDER: Record<string, number> = { spring: 1, summer: 2, fall: 3 }

/** "Fall 2025" -> 20253. null when the term can't be read. */
function termRank(term?: string): number | null {
  const m = term?.trim().match(/^(spring|summer|fall)\s+(\d{4})$/i)
  return m ? Number(m[2]) * 10 + SEASON_ORDER[m[1].toLowerCase()] : null
}

/**
 * Is attempt `b` more recent than attempt `a`? Uses the term when both have one;
 * otherwise the one listed later is treated as more recent.
 */
function isLater(a: { course: CompletedCourse; index: number }, b: { course: CompletedCourse; index: number }): boolean {
  const ra = termRank(a.course.term)
  const rb = termRank(b.course.term)
  if (ra !== null && rb !== null && ra !== rb) return rb > ra
  return b.index > a.index
}

export function calculateGpa(courses: CompletedCourse[], catalog: CourseIndex = {}): GpaResult {
  // The most recent graded attempt of each course.
  const latest = new Map<string, { course: CompletedCourse; index: number }>()
  courses.forEach((raw, index) => {
    if (!countsTowardGpa(raw)) return
    const attempt = { course: { ...raw, code: normalizeCode(raw.code) }, index }
    const current = latest.get(attempt.course.code)
    if (!current || isLater(current, attempt)) latest.set(attempt.course.code, attempt)
  })

  let points = 0
  let credits = 0
  for (const { course } of latest.values()) {
    // Variable-credit courses use their minimum (`credits`); unknown courses count as 3.
    const hours = creditsOf(course.code, catalog)
    points += GRADE_POINTS[course.grade!]! * hours
    credits += hours
  }
  const gpa = credits > 0 ? Math.round((points / credits + Number.EPSILON) * 100) / 100 : null
  return { gpa, credits, courses: latest.size }
}
