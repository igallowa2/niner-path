/**
 * Reads and saves My Profile through our API server (server/app.ts, /api/profile).
 * Errors are ApiRequestError (from ./storage); fieldErrors is set when form fields are the problem.
 */
import {
  normalizeSectionInput,
  validateSectionInput,
  type ProfileData,
  type ProfileSkill,
  type SectionInputs,
  type SectionItem,
  type SectionKey,
  type SkillSource,
} from '../../shared/profile'
import type { FormErrors } from './validation'
import { ApiRequestError, request } from './storage'

const API = '/api/profile'

export async function loadProfileData(): Promise<ProfileData> {
  const data = await request<ProfileData>(API)
  if (!data || !Array.isArray(data.experience) || !Array.isArray(data.skills)) {
    throw new ApiRequestError('The server sent profile data we could not read.')
  }
  return data
}

/** Creates (no id) or updates (with id) an item. Checks the form first, so bad data is never sent. */
export async function saveProfileItem<K extends SectionKey>(section: K, values: SectionInputs[K], id?: string): Promise<SectionItem<K>> {
  const input = normalizeSectionInput(section, values)
  const errors = validateSectionInput(section, input)
  if (Object.keys(errors).length > 0) throw new ApiRequestError(Object.values(errors).join(' '), errors as FormErrors)
  const path = id ? `${API}/${section}/${encodeURIComponent(id)}` : `${API}/${section}`
  return request<SectionItem<K>>(path, { method: id ? 'PUT' : 'POST', body: JSON.stringify(input) })
}

export function deleteProfileItem(section: SectionKey, id: string): Promise<void> {
  return request<void>(`${API}/${section}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Adds skills; returns only the ones that weren't already on the profile. */
export function addProfileSkills(names: string[], source: SkillSource): Promise<ProfileSkill[]> {
  return request<ProfileSkill[]>(`${API}/skills`, { method: 'POST', body: JSON.stringify({ names, source }) })
}

export function deleteProfileSkill(id: string): Promise<void> {
  return request<void>(`${API}/skills/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
