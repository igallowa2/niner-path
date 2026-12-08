import { describe, expect, it } from 'vitest'
import { calculateGpa } from './gpa'
import type { CourseIndex } from './progress'
import type { Course } from './types'

const course = (code: string, credits: number, creditsMax = credits): Course => ({
  code, subject: code.split(' ')[0], number: code.split(' ')[1], title: code, credits, creditsMax, description: '',
  prerequisitesRaw: '', corequisitesRaw: '', prerequisites: null, corequisites: null, prereqStatus: 'none',
  prereqReviewReasons: [], skills: [], sourceUrl: '',
})
const catalog: CourseIndex = {
  'ECON 2101': course('ECON 2101', 3),
  'MATH 1120': course('MATH 1120', 4),
  'ECON 4890': course('ECON 4890', 1, 6),
}

describe('calculateGpa', () => {
  it('weights A-F grades by credits and rounds to 2 decimals', () => {
    // (4*3 + 3*4) / 7 = 3.428...
    expect(calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'A' },
      { code: 'MATH 1120', status: 'completed', grade: 'B' },
    ], catalog)).toEqual({ gpa: 3.43, credits: 7, courses: 2 })
  })

  it("skips P, S, U, W, I, blank grades, and courses in progress", () => {
    const result = calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'C' },
      { code: 'MATH 1120', status: 'completed', grade: 'P' },
      { code: 'ECON 1101', status: 'completed', grade: 'W' },
      { code: 'ECON 1102', status: 'completed', grade: 'I' },
      { code: 'ECON 1201', status: 'completed', grade: 'S' },
      { code: 'ECON 1202', status: 'completed', grade: 'U' },
      { code: 'ECON 3112', status: 'completed' },
      { code: 'ECON 3125', status: 'in-progress' },
    ], catalog)
    expect(result).toEqual({ gpa: 2, credits: 3, courses: 1 })
  })

  it('returns null when nothing has a letter grade yet', () => {
    expect(calculateGpa([{ code: 'ECON 2101', status: 'completed' }], catalog)).toEqual({ gpa: null, credits: 0, courses: 0 })
    expect(calculateGpa([], catalog).gpa).toBeNull()
  })

  it('counts F as 0 points', () => {
    expect(calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'F' },
      { code: 'MATH 1120', status: 'completed', grade: 'A' },
    ], catalog).gpa).toBe(2.29) // 16 / 7
  })

  it('counts only the most recent attempt of a repeated course', () => {
    const repeated = calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'A', term: 'Fall 2025' },
      { code: 'econ 2101', status: 'completed', grade: 'D', term: 'Spring 2025' },
    ], catalog)
    expect(repeated).toEqual({ gpa: 4, credits: 3, courses: 1 })
    // Without terms, the one listed later is the latest.
    expect(calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'D' },
      { code: 'ECON 2101', status: 'completed', grade: 'B' },
    ], catalog).gpa).toBe(3)
    // A later W doesn't replace the earlier grade.
    expect(calculateGpa([
      { code: 'ECON 2101', status: 'completed', grade: 'C', term: 'Spring 2025' },
      { code: 'ECON 2101', status: 'completed', grade: 'W', term: 'Fall 2025' },
    ], catalog).gpa).toBe(2)
  })

  it('uses the minimum credits for variable-credit courses and 3 for unknown courses', () => {
    expect(calculateGpa([
      { code: 'ECON 4890', status: 'completed', grade: 'A' }, // 1-6 credits: counts as 1
      { code: 'HIST 1100', status: 'completed', grade: 'C' }, // not in the catalog: 3
    ], catalog)).toEqual({ gpa: 2.5, credits: 4, courses: 2 })
  })
})
