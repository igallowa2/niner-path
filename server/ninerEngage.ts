/**
 * UNC Charlotte student organizations from NinerEngage (Campus Labs Engage).
 * Public search API, no key needed:
 *   GET https://ninerengage.charlotte.edu/api/discovery/search/organizations?top=100&skip=0
 * It returns at most 100 per page, so we keep asking (skip=100, 200, ...) until a page is short.
 */
import { interestsFor, type CatalogClub } from '../shared/clubs'
import { ApiError, errorFromUpstreamStatus, fetchWithTimeout } from './errors'

const BASE = 'https://ninerengage.charlotte.edu'
const SEARCH_URL = `${BASE}/api/discovery/search/organizations`
const LOGO_URL = 'https://se-images.campuslabs.com/clink/images/'
export const PAGE_SIZE = 100
/** Safety stop: about 6 pages are normal (608 orgs). */
const MAX_PAGES = 20
export const SUMMARY_MAX = 220

/** The parts of NinerEngage's reply that we use. */
export interface EngageOrgRaw {
  Id: string | number
  Name?: string | null
  ShortName?: string | null
  WebsiteKey?: string | null
  Summary?: string | null
  Description?: string | null
  CategoryNames?: string[] | null
  ProfilePicture?: string | null
  Status?: string | null
}

interface EngageSearchRaw {
  value?: EngageOrgRaw[]
}

/** University offices and departments, not student clubs. Matched as whole words in the name. */
const OFFICE_WORDS = /\b(office|services|center|centre|department|college of|staff)\b/i
/** Placeholder pages in NinerEngage, like "Bach-Org-Test" and "ARCHIVE". */
const PLACEHOLDER_WORDS = /\b(test|archive|archived|sandbox|template)\b/i

/** Turns HTML (or plain text) into plain text: drops tags, decodes common entities, squeezes spaces. */
export function toPlainText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;|&ndash;/gi, '-')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim()
}

/** Cuts text to about `max` characters at a word break and adds "…". */
export function shorten(text: string, max = SUMMARY_MAX): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:-]+$/, '')}…`
}

/** true for active student clubs; false for inactive ones and university offices. */
export function isStudentClub(org: EngageOrgRaw): boolean {
  if (org.Status !== 'Active') return false
  if ((org.CategoryNames ?? []).includes('Campus Department')) return false
  const name = org.Name ?? ''
  return !OFFICE_WORDS.test(name) && !PLACEHOLDER_WORDS.test(name)
}

export function normalizeClub(org: EngageOrgRaw): CatalogClub {
  const name = (org.Name ?? '').trim()
  const categories = (org.CategoryNames ?? []).map((c) => c.trim()).filter(Boolean)
  const summary = toPlainText(org.Summary || org.Description || '')
  return {
    id: String(org.Id),
    name,
    summary: shorten(summary),
    engageUrl: org.WebsiteKey ? `${BASE}/organization/${encodeURIComponent(org.WebsiteKey)}` : `${BASE}/organizations`,
    logoUrl: org.ProfilePicture ? `${LOGO_URL}${encodeURIComponent(org.ProfilePicture)}?preset=small-sq` : '',
    categories,
    interests: interestsFor(name, categories),
  }
}

/** Every active student club, sorted by name. Throws ApiError if NinerEngage can't be reached. */
export async function fetchAllClubs(fetchImpl: typeof fetch): Promise<CatalogClub[]> {
  const orgs: EngageOrgRaw[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `${SEARCH_URL}?top=${PAGE_SIZE}&skip=${page * PAGE_SIZE}`
    const res = await fetchWithTimeout(fetchImpl, 'NinerEngage', url, { headers: { Accept: 'application/json' } }, 15000)
    if (!res.ok) throw errorFromUpstreamStatus('NinerEngage', res.status)
    let body: EngageSearchRaw
    try {
      body = (await res.json()) as EngageSearchRaw
    } catch {
      throw new ApiError('upstream', 'NinerEngage sent a reply we could not read.')
    }
    const items = Array.isArray(body.value) ? body.value : []
    orgs.push(...items)
    if (items.length < PAGE_SIZE) break
  }

  const seen = new Set<string>()
  return orgs
    .filter((org) => org.Name && isStudentClub(org))
    .map(normalizeClub)
    .filter((club) => !seen.has(club.id) && !!seen.add(club.id))
    .sort((a, b) => a.name.localeCompare(b.name))
}
