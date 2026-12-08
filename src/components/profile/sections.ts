/** What each profile section is called and which fields its form has. */
import {
  EMPLOYMENT_TYPES,
  LOCATION_TYPES,
  type SectionInputs,
  type SectionItem,
  type SectionKey,
} from '../../../shared/profile'

export type FieldConfig =
  | { kind: 'text'; name: string; label: string; required?: boolean; placeholder?: string; type?: 'text' | 'url' }
  | { kind: 'textarea'; name: string; label: string; hint?: string }
  | { kind: 'select'; name: string; label: string; options: readonly string[] }
  | { kind: 'month'; name: string; label: string; required?: boolean; /** hidden while "current" is checked */ endOfCurrent?: boolean }
  | { kind: 'current'; name: 'current'; label: string }
  | { kind: 'skills'; name: 'skills'; label: string }
  | { kind: 'association'; name: 'associatedWith'; label: string }

export interface SectionConfig {
  title: string
  /** "experience", "license or certification", ... for "Add experience" */
  singular: string
  fields: FieldConfig[]
  empty: SectionInputs[SectionKey]
}

const BULLETS = 'Use a new line for each point. Start a line with "-" for a bullet.'

export const SECTIONS: { [K in SectionKey]: SectionConfig & { empty: SectionInputs[K] } } = {
  experience: {
    title: 'Experience',
    singular: 'experience',
    fields: [
      { kind: 'text', name: 'title', label: 'Title', required: true, placeholder: 'e.g. Data Analyst Intern' },
      { kind: 'select', name: 'employmentType', label: 'Employment type', options: EMPLOYMENT_TYPES },
      { kind: 'text', name: 'organization', label: 'Company or organization', required: true, placeholder: 'e.g. Truist' },
      { kind: 'current', name: 'current', label: 'I currently work here' },
      { kind: 'month', name: 'startMonth', label: 'Start date', required: true },
      { kind: 'month', name: 'endMonth', label: 'End date', required: true, endOfCurrent: true },
      { kind: 'text', name: 'location', label: 'Location', placeholder: 'e.g. Charlotte, NC' },
      { kind: 'select', name: 'locationType', label: 'Location type', options: LOCATION_TYPES },
      { kind: 'textarea', name: 'description', label: 'Description', hint: BULLETS },
      { kind: 'skills', name: 'skills', label: 'Skills' },
    ],
    empty: {
      title: '', organization: '', employmentType: '', location: '', locationType: '',
      startMonth: '', endMonth: '', current: false, description: '', skills: [],
    },
  },
  education: {
    title: 'Education',
    singular: 'education',
    fields: [
      { kind: 'text', name: 'school', label: 'School', required: true, placeholder: 'e.g. UNC Charlotte' },
      { kind: 'text', name: 'degree', label: 'Degree', placeholder: "e.g. Bachelor's" },
      { kind: 'text', name: 'fieldOfStudy', label: 'Field of study', placeholder: 'e.g. Economics' },
      { kind: 'month', name: 'startMonth', label: 'Start date' },
      { kind: 'month', name: 'endMonth', label: 'End date (or expected)' },
      { kind: 'textarea', name: 'activities', label: 'Activities and societies', hint: 'e.g. Economics Club, Intramural soccer' },
      { kind: 'textarea', name: 'description', label: 'Description', hint: BULLETS },
      { kind: 'skills', name: 'skills', label: 'Skills' },
    ],
    empty: { school: '', degree: '', fieldOfStudy: '', startMonth: '', endMonth: '', activities: '', description: '', skills: [] },
  },
  certifications: {
    title: 'Licenses & certifications',
    singular: 'license or certification',
    fields: [
      { kind: 'text', name: 'name', label: 'Name', required: true, placeholder: 'e.g. Google Data Analytics Certificate' },
      { kind: 'text', name: 'issuer', label: 'Issuing organization', required: true, placeholder: 'e.g. Google' },
      { kind: 'month', name: 'issueMonth', label: 'Issue date', required: true },
      { kind: 'month', name: 'expirationMonth', label: 'Expiration date (optional)' },
      { kind: 'text', name: 'credentialId', label: 'Credential ID' },
      { kind: 'text', name: 'credentialUrl', label: 'Credential URL', type: 'url', placeholder: 'https://' },
      { kind: 'skills', name: 'skills', label: 'Skills' },
    ],
    empty: { name: '', issuer: '', issueMonth: '', expirationMonth: '', credentialId: '', credentialUrl: '', skills: [] },
  },
  projects: {
    title: 'Projects',
    singular: 'project',
    fields: [
      { kind: 'text', name: 'name', label: 'Project name', required: true },
      { kind: 'current', name: 'current', label: "I'm currently working on this project" },
      { kind: 'month', name: 'startMonth', label: 'Start date' },
      { kind: 'month', name: 'endMonth', label: 'End date', endOfCurrent: true },
      { kind: 'textarea', name: 'description', label: 'Description', hint: BULLETS },
      { kind: 'text', name: 'url', label: 'Project link (optional)', type: 'url', placeholder: 'https://' },
      { kind: 'skills', name: 'skills', label: 'Skills' },
      { kind: 'association', name: 'associatedWith', label: 'Associated with' },
    ],
    empty: { name: '', startMonth: '', endMonth: '', current: false, description: '', url: '', skills: [], associatedWith: '' },
  },
  organizations: {
    title: 'Organizations',
    singular: 'organization',
    fields: [
      { kind: 'text', name: 'name', label: 'Organization', required: true, placeholder: 'e.g. Economics Club' },
      { kind: 'text', name: 'position', label: 'Position held', placeholder: 'e.g. Treasurer' },
      { kind: 'current', name: 'current', label: "I'm still a member" },
      { kind: 'month', name: 'startMonth', label: 'Start date' },
      { kind: 'month', name: 'endMonth', label: 'End date', endOfCurrent: true },
      { kind: 'association', name: 'associatedWith', label: 'Associated with' },
      { kind: 'textarea', name: 'description', label: 'Description', hint: BULLETS },
    ],
    empty: { name: '', position: '', startMonth: '', endMonth: '', current: false, associatedWith: '', description: '' },
  },
}

/** How an item is named in buttons and confirmations: "Data Analyst Intern at Truist", "UNC Charlotte", ... */
export function itemName(section: SectionKey, item: SectionItem<SectionKey>): string {
  const v = item as unknown as Record<string, string>
  if (section === 'experience') return `${v.title} at ${v.organization}`
  if (section === 'education') return v.school
  return v.name
}

/** The item's fields without its id, for filling the edit form. */
export function formValues<K extends SectionKey>(section: K, item?: SectionItem<K>): SectionInputs[K] {
  const empty = SECTIONS[section].empty as SectionInputs[K]
  if (!item) return { ...empty }
  const { id: _id, ...rest } = item as SectionItem<K> & { id: string }
  return { ...empty, ...rest } as SectionInputs[K]
}
