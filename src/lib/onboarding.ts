/**
 * The answers a student gives in onboarding (issue #11), and where they're kept.
 *
 * For now they're saved in this browser's localStorage, like My Degree's courses.
 * Once user accounts (issue #27) are merged, they should move to the database so they
 * follow the student to any computer. Only this file would need to change.
 */

export const ONBOARDING_KEY = 'niner-path.onboarding'

export interface OnboardingAnswers {
  // Step 1: Account
  firstName: string
  lastName: string
  preferredName: string
  email: string
  // Step 2: Studies
  major: string
  minor: string
  /** e.g. "2023-2024" */
  catalogYear: string
  /** e.g. "December 2026" (May, August, or December, then the year) */
  graduationTerm: string
  university: string
  // Step 3: Skills
  skills: string[]
  // Step 4: Experience
  experience: string
  /** Only the file's name. The file itself isn't uploaded anywhere yet. */
  resumeName: string
  // Step 5: Goals
  targetRoles: string[]
  jobTypes: string[]
  industries: string[]
  locations: string[]
  // Step 6: Interests
  updates: string[]
  emailUpdates: boolean
}

export const EMPTY_ANSWERS: OnboardingAnswers = {
  firstName: '',
  lastName: '',
  preferredName: '',
  email: '',
  major: '',
  minor: '',
  catalogYear: '',
  graduationTerm: '',
  university: 'UNC Charlotte',
  skills: [],
  experience: '',
  resumeName: '',
  targetRoles: [],
  jobTypes: [],
  industries: [],
  locations: [],
  updates: ['Job matches', 'Campus events'],
  emailUpdates: false,
}

/** What is stored under ONBOARDING_KEY: the answers, plus where the student is in the flow. */
export interface SavedOnboarding {
  answers: OnboardingAnswers
  /** The step to reopen (0-5) while onboarding isn't finished yet. */
  currentStep: number
  /** When the student clicked "Go to my dashboard" (ISO time), or null if they haven't yet. */
  completedAt: string | null
}

/** Old keys from the Figma prototype. Removed so nothing reads stale profile data from them. */
const LEGACY_KEYS = ['niner-path.profile', 'niner-path-profile', 'niner-path-onboarding-extra']

function removeLegacyKeys() {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    // Storage blocked: nothing to clean up.
  }
}

// ---- Catalog year and graduation formats ----

/** UNC Charlotte degree terms. The month is what we store, e.g. "December 2026". */
export const GRADUATION_TERMS = [
  { label: 'Spring (May)', month: 'May' },
  { label: 'Summer (August)', month: 'August' },
  { label: 'Fall (December)', month: 'December' },
] as const

const SEASON_TO_MONTH: Record<string, string> = {
  spring: 'May', may: 'May',
  summer: 'August', august: 'August', aug: 'August',
  fall: 'December', december: 'December', dec: 'December',
}

/** The catalog years a student can pick, newest first ("2026-2027" ... "2019-2020"). */
export function catalogYearOptions(newestStartYear = 2026, count = 8): string[] {
  return Array.from({ length: count }, (_, i) => `${newestStartYear - i}-${newestStartYear - i + 1}`)
}

/** Graduation years to choose from: this year and the next six. */
export function graduationYearOptions(now = new Date()): number[] {
  const year = now.getFullYear()
  return Array.from({ length: 7 }, (_, i) => year + i)
}

/** "2023-2024" with any dash or spaces (Figma used an en dash) -> "2023-2024". Anything else -> "". */
export function normalizeCatalogYear(value: string): string {
  const match = value.trim().match(/^(\d{4})\s*[-\u2013\u2014]\s*(\d{4})$/)
  return match ? `${match[1]}-${match[2]}` : ''
}

/** "Fall 2026", "Dec 2026", or "December 2026" -> "December 2026". Anything else -> "". */
export function normalizeGraduationTerm(value: string): string {
  const match = value.trim().match(/^([A-Za-z]+)\.?\s+(\d{4})$/)
  const month = match && SEASON_TO_MONTH[match[1].toLowerCase()]
  return month ? `${month} ${match[2]}` : ''
}

/** Fills in missing fields and fixes old formats in saved answers. */
function cleanAnswers(saved: Partial<OnboardingAnswers>): OnboardingAnswers {
  const answers = { ...EMPTY_ANSWERS, ...saved }
  return {
    ...answers,
    catalogYear: normalizeCatalogYear(answers.catalogYear),
    graduationTerm: normalizeGraduationTerm(answers.graduationTerm),
  }
}

// ---- Reading and saving ----

/**
 * Everything saved for onboarding, or null if nothing is saved (or storage is blocked or broken).
 * Also removes the old prototype keys.
 */
export function loadSavedOnboarding(): SavedOnboarding | null {
  removeLegacyKeys()
  try {
    const raw = localStorage.getItem(ONBOARDING_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Partial<SavedOnboarding> & Partial<OnboardingAnswers>
    if (!saved || typeof saved !== 'object') return null
    // The first version saved the answers directly, and only when the student finished.
    if (!saved.answers && typeof saved.firstName === 'string') {
      return { answers: cleanAnswers(saved), currentStep: 0, completedAt: new Date(0).toISOString() }
    }
    if (!saved.answers || typeof saved.answers !== 'object') return null
    const step = Number(saved.currentStep)
    return {
      answers: cleanAnswers(saved.answers),
      currentStep: Number.isInteger(step) && step >= 0 && step <= 5 ? step : 0,
      completedAt: typeof saved.completedAt === 'string' ? saved.completedAt : null,
    }
  } catch {
    return null
  }
}

/** The answers, but only once onboarding is finished. */
export function loadOnboarding(): OnboardingAnswers | null {
  const saved = loadSavedOnboarding()
  return saved?.completedAt ? saved.answers : null
}

export function isOnboardingComplete(): boolean {
  return Boolean(loadSavedOnboarding()?.completedAt)
}

function write(saved: SavedOnboarding): boolean {
  try {
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify(saved))
    return true
  } catch {
    return false
  }
}

/** Saves an unfinished onboarding, so a refresh comes back to the same step. Never marks it complete. */
export function saveOnboardingDraft(answers: OnboardingAnswers, currentStep: number): boolean {
  return write({ answers, currentStep, completedAt: null })
}

/** Called by "Go to my dashboard": saves the answers and marks onboarding complete. */
export function completeOnboarding(answers: OnboardingAnswers, now = new Date()): boolean {
  return write({ answers, currentStep: 0, completedAt: now.toISOString() })
}

/** Splits "Data Analyst, Financial Analyst" into ["Data Analyst", "Financial Analyst"]. */
export function splitList(text: string): string[] {
  return text.split(',').map((item) => item.trim()).filter(Boolean)
}

/** The name to greet the student by. */
export function displayName(a: OnboardingAnswers): string {
  return a.preferredName.trim() || a.firstName.trim()
}
