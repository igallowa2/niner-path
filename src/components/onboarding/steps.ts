/** Text and options for the onboarding steps, from the Figma Make file "Onboarding User Flow". */

/** Label, heading, and subtitle for each step, in order (from the Figma Make file). */
export const STEPS = [
  { label: 'Account', heading: 'Let’s get to know you', subtitle: 'Start with the basics. You can update any of this later from your profile.' },
  { label: 'Studies', heading: 'Build your academic path', subtitle: 'Your program details help us connect courses, milestones and opportunities.' },
  { label: 'Skills', heading: 'Show what you can do', subtitle: 'Add the strengths you already have. We’ll help you decide what to build next.' },
  { label: 'Experience', heading: 'Tell your story', subtitle: 'Every experience counts, even if it wasn’t a formal job.' },
  { label: 'Goals', heading: 'Choose where you’re headed', subtitle: 'We’ll use your goals to surface more relevant roles, skills and experiences.' },
  { label: 'Interests', heading: 'Make Niner Path yours', subtitle: 'Choose what you want to hear about. You’re always in control.' },
] as const

export const SUGGESTED_SKILLS = ['Excel', 'Data analysis', 'Public speaking', 'Leadership', 'Research']
export const JOB_TYPE_OPTIONS = ['Internship', 'Full-time', 'Part-time', 'Co-op']
export const INDUSTRY_OPTIONS = ['Technology', 'Finance', 'Healthcare', 'Consulting', 'Government', 'Nonprofit']
export const UPDATE_OPTIONS = ['Job matches', 'Campus events', 'Skill recommendations', 'Academic milestones']
export const MAX_RESUME_BYTES = 5 * 1024 * 1024
