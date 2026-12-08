import { completeOnboarding, EMPTY_ANSWERS, type OnboardingAnswers } from '../lib/onboarding'

/** A made-up student for tests. */
export const TEST_STUDENT: OnboardingAnswers = {
  ...EMPTY_ANSWERS,
  firstName: 'Sam',
  lastName: 'Rivera',
  email: 'srivera@charlotte.edu',
  major: 'Economics',
  minor: 'Software Development',
  catalogYear: '2023-2024',
  graduationTerm: 'December 2026',
  skills: ['Excel'],
  targetRoles: ['Data Analyst'],
}

/** Saves a finished onboarding, so the app opens normally instead of sending the test to onboarding. */
export function finishOnboardingForTest(overrides: Partial<OnboardingAnswers> = {}) {
  completeOnboarding({ ...TEST_STUDENT, ...overrides })
}
