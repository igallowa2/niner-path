// Data-access layer for My Profile. The API (server/app.ts) talks to the database only
// through these functions.
//
// TODO(user accounts, feature/27): single-user for now, like job applications. When the
// User model lands, take the signed-in user's id here and add `where: { userId }` to every query.
import {
  isSectionKey,
  isSkillSource,
  normalizeSectionInput,
  sameSkill,
  SECTION_KEYS,
  validateSectionInput,
  validateSkillName,
  type FieldErrors,
  type ProfileData,
  type ProfileSkill,
  type SectionItem,
  type SectionKey,
  type SkillSource,
} from '../shared/profile'
import { prisma } from './db'

export class ProfileValidationError extends Error {
  errors: FieldErrors
  constructor(errors: FieldErrors) {
    super('Invalid profile data')
    this.name = 'ProfileValidationError'
    this.errors = errors
  }
}

export class ProfileNotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProfileNotFoundError'
  }
}

type Row = Record<string, unknown> & { id: string }

/** The few Prisma calls every section uses. Each section's Prisma model fits this shape. */
interface Table {
  findMany(args: { orderBy: { createdAt: 'asc' } }): Promise<Row[]>
  findUnique(args: { where: { id: string } }): Promise<Row | null>
  create(args: { data: Record<string, unknown> }): Promise<Row>
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<Row>
  deleteMany(args: { where: { id: string } }): Promise<{ count: number }>
}

const tables: Record<SectionKey, Table> = {
  experience: prisma.experience as unknown as Table,
  education: prisma.education as unknown as Table,
  certifications: prisma.certification as unknown as Table,
  projects: prisma.project as unknown as Table,
  organizations: prisma.organization as unknown as Table,
}

const LABELS: Record<SectionKey, string> = {
  experience: 'Experience',
  education: 'Education',
  certifications: 'Certification',
  projects: 'Project',
  organizations: 'Organization',
}

function parseSkills(value: unknown): string[] {
  try {
    const list: unknown = JSON.parse(typeof value === 'string' ? value : '[]')
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}

/** A database row -> the item shape the app uses (skills as a list, no timestamps). */
function toItem<K extends SectionKey>(section: K, row: Row): SectionItem<K> {
  const { createdAt: _created, updatedAt: _updated, ...rest } = row
  const item: Record<string, unknown> = { ...rest }
  if (section !== 'organizations') item.skills = parseSkills(row.skills)
  return item as unknown as SectionItem<K>
}

/** Clean input -> database columns (skills as JSON text). */
function toColumns(input: object): Record<string, unknown> {
  const data: Record<string, unknown> = { ...input }
  if (Array.isArray(data.skills)) data.skills = JSON.stringify(data.skills)
  return data
}

function sectionOrThrow(section: string): SectionKey {
  if (!isSectionKey(section)) throw new ProfileNotFoundError(`Unknown profile section "${section}".`)
  return section
}

/** "experience:abc" must point to an experience or education entry that exists. */
async function checkAssociation(input: object): Promise<void> {
  const value = (input as { associatedWith?: string }).associatedWith
  if (!value) return
  const [kind, id] = value.split(':')
  const row = await tables[kind as SectionKey].findUnique({ where: { id } })
  if (!row) throw new ProfileValidationError({ associatedWith: 'That entry no longer exists. Pick another one.' })
}

async function cleanInput(section: SectionKey, body: unknown) {
  const input = normalizeSectionInput(section, body)
  const errors = validateSectionInput(section, input)
  if (Object.keys(errors).length > 0) throw new ProfileValidationError(errors)
  await checkAssociation(input)
  return input
}

/** Items in one section, oldest first (the page sorts them for display). */
export async function listSection(section: string): Promise<SectionItem<SectionKey>[]> {
  const key = sectionOrThrow(section)
  const rows = await tables[key].findMany({ orderBy: { createdAt: 'asc' } })
  return rows.map((r) => toItem(key, r))
}

/** Saves a new item. Throws ProfileValidationError on bad input. */
export async function createItem(section: string, body: unknown): Promise<SectionItem<SectionKey>> {
  const key = sectionOrThrow(section)
  const input = await cleanInput(key, body)
  return toItem(key, await tables[key].create({ data: toColumns(input) }))
}

/** Replaces an item's fields. */
export async function updateItem(section: string, id: string, body: unknown): Promise<SectionItem<SectionKey>> {
  const key = sectionOrThrow(section)
  if (!(await tables[key].findUnique({ where: { id } }))) throw new ProfileNotFoundError(`${LABELS[key]} ${id} was not found.`)
  const input = await cleanInput(key, body)
  return toItem(key, await tables[key].update({ where: { id }, data: toColumns(input) }))
}

/**
 * Deletes an item. Projects and organizations that were "associated with" it are kept,
 * but no longer point to it.
 */
export async function deleteItem(section: string, id: string): Promise<void> {
  const key = sectionOrThrow(section)
  const { count } = await tables[key].deleteMany({ where: { id } })
  if (count === 0) throw new ProfileNotFoundError(`${LABELS[key]} ${id} was not found.`)
  if (key === 'experience' || key === 'education') {
    const link = `${key}:${id}`
    await prisma.project.updateMany({ where: { associatedWith: link }, data: { associatedWith: '' } })
    await prisma.organization.updateMany({ where: { associatedWith: link }, data: { associatedWith: '' } })
  }
}

// ---------- Skills ----------

function toSkill(row: { id: string; name: string; source: string; createdAt: Date }): ProfileSkill {
  return { id: row.id, name: row.name, source: row.source as SkillSource, createdAt: row.createdAt.toISOString() }
}

export async function listSkills(): Promise<ProfileSkill[]> {
  const rows = await prisma.profileSkill.findMany({ orderBy: { createdAt: 'asc' } })
  return rows.map(toSkill)
}

/**
 * Adds skills (one or many). Names already on the profile (any case) are skipped.
 * Body: { name, source } or { names: [...], source }. Returns only the skills that were added.
 */
export async function addSkills(body: unknown): Promise<ProfileSkill[]> {
  const b = (body ?? {}) as { name?: unknown; names?: unknown; source?: unknown }
  const source = b.source ?? 'manual'
  if (!isSkillSource(source)) throw new ProfileValidationError({ source: 'Source must be manual, resume, or profile.' })
  const raw = Array.isArray(b.names) ? b.names : [b.name]
  const names: string[] = []
  for (const value of raw) {
    const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
    const problem = validateSkillName(name)
    if (problem) throw new ProfileValidationError({ name: problem })
    if (!names.some((n) => sameSkill(n, name))) names.push(name)
  }
  if (names.length > 200) throw new ProfileValidationError({ name: 'Add up to 200 skills at a time.' })

  const existing = await prisma.profileSkill.findMany({ select: { name: true } })
  const fresh = names.filter((n) => !existing.some((e) => sameSkill(e.name, n)))
  const added: ProfileSkill[] = []
  for (const name of fresh) added.push(toSkill(await prisma.profileSkill.create({ data: { name, source } })))
  return added
}

export async function deleteSkill(id: string): Promise<void> {
  const { count } = await prisma.profileSkill.deleteMany({ where: { id } })
  if (count === 0) throw new ProfileNotFoundError(`Skill ${id} was not found.`)
}

/** Everything on the profile in one reply, for loading the app. */
export async function getProfileData(): Promise<ProfileData> {
  const [experience, education, certifications, projects, organizations, skills] = await Promise.all([
    ...SECTION_KEYS.map((s) => listSection(s)),
    listSkills(),
  ])
  return { experience, education, certifications, projects, organizations, skills } as ProfileData
}
