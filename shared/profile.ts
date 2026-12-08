/**
 * My Profile data shapes, shared by the server (server/profileRepository.ts) and the React app.
 * The same checks run in the browser (so forms can show messages right away) and on the
 * server (so bad data is never saved).
 *
 * Dates are month and year only, written "YYYY-MM" ("2026-03"). "" means not set.
 */

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Internship', 'Volunteer', 'Freelance'] as const
export const LOCATION_TYPES = ['On-site', 'Hybrid', 'Remote'] as const
/** manual = added by the student, resume = resume import, profile = copied from the profile answers. */
export const SKILL_SOURCES = ['manual', 'resume', 'profile'] as const

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]
export type LocationType = (typeof LOCATION_TYPES)[number]
export type SkillSource = (typeof SKILL_SOURCES)[number]

export interface ExperienceInput {
  title: string
  organization: string
  employmentType: EmploymentType | ''
  location: string
  locationType: LocationType | ''
  startMonth: string
  endMonth: string
  current: boolean
  description: string
  skills: string[]
}

export interface EducationInput {
  school: string
  degree: string
  fieldOfStudy: string
  startMonth: string
  endMonth: string
  activities: string
  description: string
  skills: string[]
}

export interface CertificationInput {
  name: string
  issuer: string
  issueMonth: string
  expirationMonth: string
  credentialId: string
  credentialUrl: string
  skills: string[]
}

export interface ProjectInput {
  name: string
  startMonth: string
  endMonth: string
  current: boolean
  description: string
  url: string
  skills: string[]
  /** "experience:<id>", "education:<id>", or "" */
  associatedWith: string
}

export interface OrganizationInput {
  name: string
  position: string
  startMonth: string
  endMonth: string
  current: boolean
  associatedWith: string
  description: string
}

/** The profile sections stored as lists of items. Skills are separate (ProfileSkill). */
export interface SectionInputs {
  experience: ExperienceInput
  education: EducationInput
  certifications: CertificationInput
  projects: ProjectInput
  organizations: OrganizationInput
}
export type SectionKey = keyof SectionInputs
export type SectionItem<K extends SectionKey> = SectionInputs[K] & { id: string }

export const SECTION_KEYS: SectionKey[] = ['experience', 'education', 'certifications', 'projects', 'organizations']

export function isSectionKey(value: unknown): value is SectionKey {
  return typeof value === 'string' && (SECTION_KEYS as string[]).includes(value)
}

export interface ProfileSkill {
  id: string
  name: string
  source: SkillSource
  /** ISO time */
  createdAt: string
}

/** Everything on the profile, as GET /api/profile returns it. */
export interface ProfileData {
  experience: SectionItem<'experience'>[]
  education: SectionItem<'education'>[]
  certifications: SectionItem<'certifications'>[]
  projects: SectionItem<'projects'>[]
  organizations: SectionItem<'organizations'>[]
  skills: ProfileSkill[]
}

export const EMPTY_PROFILE_DATA: ProfileData = {
  experience: [], education: [], certifications: [], projects: [], organizations: [], skills: [],
}

/** field -> message */
export type FieldErrors = Record<string, string>

// ---------- Limits ----------

export const MAX_TEXT = 150
export const MAX_DESCRIPTION = 2000
export const MAX_SKILLS_PER_ITEM = 50
export const MAX_SKILL_NAME = 80

// ---------- Turning untrusted input into clean input ----------

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
/** Keeps line breaks (descriptions may have bullets), trims each end. */
const longText = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : '')
const bool = (v: unknown) => v === true

/** Cleans a skill list: trims, drops blanks, and removes repeats (ignoring case). */
export function cleanSkillNames(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const raw of value) {
    const name = text(raw).replace(/\s+/g, ' ')
    if (name && !out.some((s) => sameSkill(s, name))) out.push(name)
  }
  return out
}

export function sameSkill(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/** Turns a request body (or form state) into clean input for a section. Missing fields become "". */
export function normalizeSectionInput<K extends SectionKey>(section: K, body: unknown): SectionInputs[K] {
  const b = (body ?? {}) as Record<string, unknown>
  const inputs: { [S in SectionKey]: () => SectionInputs[S] } = {
    experience: () => {
      const current = bool(b.current)
      return {
        title: text(b.title),
        organization: text(b.organization),
        employmentType: text(b.employmentType) as EmploymentType | '',
        location: text(b.location),
        locationType: text(b.locationType) as LocationType | '',
        startMonth: text(b.startMonth),
        endMonth: current ? '' : text(b.endMonth),
        current,
        description: longText(b.description),
        skills: cleanSkillNames(b.skills),
      }
    },
    education: () => ({
      school: text(b.school),
      degree: text(b.degree),
      fieldOfStudy: text(b.fieldOfStudy),
      startMonth: text(b.startMonth),
      endMonth: text(b.endMonth),
      activities: longText(b.activities),
      description: longText(b.description),
      skills: cleanSkillNames(b.skills),
    }),
    certifications: () => ({
      name: text(b.name),
      issuer: text(b.issuer),
      issueMonth: text(b.issueMonth),
      expirationMonth: text(b.expirationMonth),
      credentialId: text(b.credentialId),
      credentialUrl: text(b.credentialUrl),
      skills: cleanSkillNames(b.skills),
    }),
    projects: () => {
      const current = bool(b.current)
      return {
        name: text(b.name),
        startMonth: text(b.startMonth),
        endMonth: current ? '' : text(b.endMonth),
        current,
        description: longText(b.description),
        url: text(b.url),
        skills: cleanSkillNames(b.skills),
        associatedWith: text(b.associatedWith),
      }
    },
    organizations: () => {
      const current = bool(b.current)
      return {
        name: text(b.name),
        position: text(b.position),
        startMonth: text(b.startMonth),
        endMonth: current ? '' : text(b.endMonth),
        current,
        associatedWith: text(b.associatedWith),
        description: longText(b.description),
      }
    },
  }
  return inputs[section]() as SectionInputs[K]
}

// ---------- Checks ----------

/** "2026-03" with a real month. */
export function isMonth(value: string): boolean {
  const m = value.match(/^(\d{4})-(\d{2})$/)
  return !!m && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[1]) >= 1900 && Number(m[1]) <= 2100
}

/** A full http(s) link. */
export function isWebLink(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/** Checks clean input (from normalizeSectionInput). Returns {} when everything is fine. */
export function validateSectionInput<K extends SectionKey>(section: K, input: SectionInputs[K]): FieldErrors {
  const errors: FieldErrors = {}
  const values = input as unknown as Record<string, unknown>

  const required = (field: string, label: string) => {
    if (!values[field]) errors[field] = `Please enter ${label}.`
  }
  const maxLength = (field: string, max: number) => {
    const v = values[field]
    if (typeof v === 'string' && v.length > max && !errors[field]) errors[field] = `Keep this under ${max} characters.`
  }
  const month = (field: string) => {
    const v = values[field]
    if (typeof v === 'string' && v && !isMonth(v)) errors[field] = 'Pick a month and year.'
  }
  const link = (field: string) => {
    const v = values[field]
    if (typeof v === 'string' && v && !isWebLink(v)) errors[field] = 'Enter a full link starting with https://'
  }
  /** End must not be before start. */
  const order = (startField: string, endField: string, message: string) => {
    const start = values[startField] as string
    const end = values[endField] as string
    if (isMonth(start) && isMonth(end) && end < start && !errors[endField]) errors[endField] = message
  }
  /** Dated roles need an end date unless they're current. */
  const endOrCurrent = () => {
    if (values.current as boolean) return
    if (!values.endMonth && !errors.endMonth) errors.endMonth = 'Pick an end date, or check that this is current.'
  }
  const skills = () => {
    const list = values.skills as string[] | undefined
    if (!list) return
    if (list.length > MAX_SKILLS_PER_ITEM) errors.skills = `Add up to ${MAX_SKILLS_PER_ITEM} skills.`
    else if (list.some((s) => s.length > MAX_SKILL_NAME)) errors.skills = `Keep each skill under ${MAX_SKILL_NAME} characters.`
  }
  const association = () => {
    const v = values.associatedWith as string
    if (v && !/^(experience|education):[\w-]+$/.test(v)) errors.associatedWith = 'Pick an experience or education entry.'
  }
  const oneOf = (field: string, options: readonly string[]) => {
    const v = values[field] as string
    if (v && !options.includes(v)) errors[field] = `Choose one of: ${options.join(', ')}.`
  }

  switch (section) {
    case 'experience':
      required('title', 'a title')
      required('organization', 'a company or organization')
      required('startMonth', 'a start date')
      oneOf('employmentType', EMPLOYMENT_TYPES)
      oneOf('locationType', LOCATION_TYPES)
      month('startMonth')
      month('endMonth')
      endOrCurrent()
      order('startMonth', 'endMonth', "The end date can't be before the start date.")
      ;['title', 'organization', 'location'].forEach((f) => maxLength(f, MAX_TEXT))
      maxLength('description', MAX_DESCRIPTION)
      skills()
      break
    case 'education':
      required('school', 'a school')
      month('startMonth')
      month('endMonth')
      order('startMonth', 'endMonth', "The end date can't be before the start date.")
      ;['school', 'degree', 'fieldOfStudy'].forEach((f) => maxLength(f, MAX_TEXT))
      maxLength('activities', MAX_DESCRIPTION)
      maxLength('description', MAX_DESCRIPTION)
      skills()
      break
    case 'certifications':
      required('name', 'a name')
      required('issuer', 'the issuing organization')
      required('issueMonth', 'an issue date')
      month('issueMonth')
      month('expirationMonth')
      order('issueMonth', 'expirationMonth', "The expiration date can't be before the issue date.")
      link('credentialUrl')
      ;['name', 'issuer', 'credentialId'].forEach((f) => maxLength(f, MAX_TEXT))
      maxLength('credentialUrl', 500)
      skills()
      break
    case 'projects':
      required('name', 'a project name')
      month('startMonth')
      month('endMonth')
      order('startMonth', 'endMonth', "The end date can't be before the start date.")
      link('url')
      association()
      maxLength('name', MAX_TEXT)
      maxLength('url', 500)
      maxLength('description', MAX_DESCRIPTION)
      skills()
      break
    case 'organizations':
      required('name', 'an organization name')
      month('startMonth')
      month('endMonth')
      order('startMonth', 'endMonth', "The end date can't be before the start date.")
      association()
      ;['name', 'position'].forEach((f) => maxLength(f, MAX_TEXT))
      maxLength('description', MAX_DESCRIPTION)
      break
  }
  return errors
}

/** Checks a new profile skill. */
export function validateSkillName(name: string): string {
  if (!name) return 'Please enter a skill.'
  if (name.length > MAX_SKILL_NAME) return `Keep each skill under ${MAX_SKILL_NAME} characters.`
  return ''
}

export function isSkillSource(value: unknown): value is SkillSource {
  return typeof value === 'string' && (SKILL_SOURCES as readonly string[]).includes(value)
}
