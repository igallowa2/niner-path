/**
 * The signed-in student's profile. This is the one place the app reads it from.
 * It comes from the student's onboarding answers (issue #11, src/lib/onboarding.ts).
 * The app sends students to onboarding until it's finished, so the empty placeholder
 * below only shows up in tests or if storage is blocked.
 */
import { displayName, loadOnboarding } from './onboarding'

export interface StudentProfile {
  firstName: string
  lastName: string
  major: string
  minor: string
  /** e.g. "December 2026" */
  graduation: string
  /** e.g. "2023-2024" */
  catalogYear: string
  /** e.g. "Data Analyst" (shown as "Targeting Data Analyst roles") */
  targetRole: string
  /** A company the student saved recently, used by the "Because you saved…" quick link. */
  recentlySavedCompany: string
}

/** Used only before onboarding is finished. No made-up student details. */
const EMPTY_PROFILE: StudentProfile = {
  firstName: '',
  lastName: '',
  major: '',
  minor: '',
  graduation: '',
  catalogYear: '',
  targetRole: '',
  recentlySavedCompany: '',
}

export function getProfile(): StudentProfile {
  const answers = loadOnboarding()
  if (!answers) return EMPTY_PROFILE
  return {
    firstName: displayName(answers),
    lastName: answers.lastName.trim(),
    major: answers.major.trim(),
    minor: answers.minor.trim(),
    graduation: answers.graduationTerm,
    catalogYear: answers.catalogYear,
    targetRole: answers.targetRoles[0] ?? '',
    // Not asked in onboarding; it will come from the Job Tracker later.
    recentlySavedCompany: '',
  }
}

/** "IG" */
export function profileInitials(p: StudentProfile): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase()
}

/** "Economics · Software Development minor · Graduating December 2026 · Targeting Data Analyst roles" */
export function profileSummary(p: StudentProfile): string {
  return [
    p.major,
    p.minor && `${p.minor} minor`,
    p.graduation && `Graduating ${p.graduation}`,
    p.targetRole && `Targeting ${p.targetRole} roles`,
  ].filter(Boolean).join(' · ')
}
