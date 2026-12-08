/**
 * UNC Charlotte clubs from NinerEngage, and the interest groups we sort them into.
 * Shared by the server (server/ninerEngage.ts) and the React app (Get Involved page).
 */

/** One club as our API sends it (GET /api/clubs). */
export interface CatalogClub {
  id: string
  name: string
  /** Plain text, about 220 characters at most. */
  summary: string
  /** The club's NinerEngage page. */
  engageUrl: string
  /** Small square logo, or '' when the club has none. */
  logoUrl: string
  /** NinerEngage's own categories, as written there. */
  categories: string[]
  /** Our interest groups (INTEREST_GROUPS). A club can be in several, or none. */
  interests: string[]
}

export interface ClubsResponse {
  clubs: CatalogClub[]
  /** ISO time the list was fetched from NinerEngage. */
  fetchedAt: string
}

export const INTEREST_GROUPS = [
  'Business & Finance',
  'Computer Science & Tech',
  'Engineering',
  'Science & Research',
  'Health & Pre-Med',
  'Law/Politics & Advocacy',
  'Arts & Design',
  'Music/Dance & Theater',
  'Media & Writing',
  'Culture & Identity',
  'Community & Social',
  'Volunteer & Service',
  'Faith & Spirituality',
  'Greek Life',
  'Sports & Fitness',
  'Gaming & Hobbies',
  'Education',
  'Graduate Students',
] as const
export type InterestGroup = (typeof INTEREST_GROUPS)[number]

/** NinerEngage category -> our groups. Categories not listed here (like "Interest") add nothing on their own. */
const CATEGORY_GROUPS: Record<string, InterestGroup[]> = {
  'Business focus': ['Business & Finance'],
  'CCI focus': ['Computer Science & Tech'],
  'Engineering Focus': ['Engineering'],
  'Science focus': ['Science & Research'],
  'Arts focus': ['Arts & Design'],
  'Education focus': ['Education'],
  Service: ['Volunteer & Service'],
  Social: ['Community & Social'],
  Multicultural: ['Culture & Identity'],
  International: ['Culture & Identity'],
  'Religious/Spiritual': ['Faith & Spirituality'],
  'Fraternity & Sorority': ['Greek Life'],
  'Sport Club': ['Sports & Fitness'],
  Performance: ['Music/Dance & Theater'],
  Media: ['Media & Writing'],
  Political: ['Law/Politics & Advocacy'],
  Graduate: ['Graduate Students'],
}

/**
 * Words in a club's name that point to a group. Matched as whole words (case doesn't matter),
 * so "AI" matches "AI Club" but not "Haitian". Short or ambiguous words are left out on purpose.
 */
const NAME_KEYWORDS: [InterestGroup, string[]][] = [
  ['Business & Finance', ['venture capital', 'entrepreneurs', 'advertising', 'analysts', 'banking', 'fintech', 'finance', 'financial', 'investment', 'investing', 'actuarial', 'accounting', 'business', 'marketing', 'economics', 'entrepreneur', 'entrepreneurship', 'real estate', 'consulting', 'supply chain', 'management', 'sales', 'trading']],
  ['Computer Science & Tech', ['compute', 'microsoft', 'drone', 'drones', 'cci', 'web', 'app', 'apps', 'blockchain', 'crypto', 'quantum', 'cyber', 'cybersecurity', 'computing', 'computer', 'ai', 'artificial intelligence', 'data', 'coding', 'programming', 'software', 'hack', 'hackers', 'robotics', 'tech', 'technology', 'informatics', 'machine learning', 'game development']],
  ['Engineering', ['fabrication', 'propulsion', 'space', 'aerospace', 'rocketry', 'hydropower', 'wind energy', 'energy', 'construction', 'mechatronics', 'urban planners', 'planning', 'engineering', 'engineers', 'ieee', 'asme', 'asce', 'aiaa', 'motorsports', 'formula', 'baja', 'solar']],
  ['Science & Research', ['microbiology', 'biochemistry', 'genetics', 'photogrammetry', 'remote sensing', 'geography', 'anthropology', 'sociology', 'meteorology', 'botany', 'urban institute', 'science', 'research', 'chemistry', 'biology', 'physics', 'math', 'mathematics', 'astronomy', 'geology', 'neuroscience', 'psychology', 'environmental', 'ecology', 'statistics']],
  ['Health & Pre-Med', ['athletic training', 'wellness', 'pre-physician', 'physician assistant', 'pre-pa', 'occupational therapy', 'respiratory', 'exercise science', 'pre-med', 'premed', 'medical', 'medicine', 'health', 'nursing', 'pre-dental', 'dental', 'pharmacy', 'physical therapy', 'kinesiology', 'public health', 'mental health', 'nutrition', 'pre-health', 'ems']],
  ['Law/Politics & Advocacy', ['democracy', 'advocates', 'activism', 'civic', 'rights', 'sustainability', 'climate', 'law', 'pre-law', 'legal', 'mock trial', 'political', 'politics', 'democrats', 'republicans', 'model un', 'model united nations', 'advocacy', 'justice', 'policy', 'debate', 'government']],
  ['Arts & Design', ['illustration', 'journaling', 'clothing', 'crocheting', 'sewing', 'sculpture', 'printmaking', 'graphic', 'creative', 'art', 'arts', 'design', 'architecture', 'photography', 'film', 'animation', 'fashion', 'drawing', 'painting', 'ceramics', 'crochet', 'knitting']],
  ['Music/Dance & Theater', ['music', 'dance', 'theatre', 'theater', 'choir', 'a cappella', 'acappella', 'band', 'orchestra', 'step', 'improv', 'comedy', 'k-pop', 'kpop', 'jazz', 'drumline']],
  ['Media & Writing', ['poet', 'poets', 'storytelling', 'youtube', 'content creators', 'communication', 'media', 'radio', 'newspaper', 'journal', 'journalism', 'magazine', 'writing', 'writers', 'literary', 'poetry', 'podcast', 'broadcast', 'publications']],
  ['Culture & Identity', ['first gen', 'brazilian', 'senegambian', 'pasifika', 'nepali', 'nepalese', 'bangladeshi', 'ghanaian', 'ethiopian', 'eritrean', 'somali', 'sudanese', 'kenyan', 'cameroonian', 'congolese', 'turkish', 'persian', 'iranian', 'egyptian', 'palestinian', 'lebanese', 'mexican', 'colombian', 'venezuelan', 'puerto rican', 'dominican', 'cuban', 'jamaican', 'trinidad', 'italian', 'german', 'french', 'russian', 'ukrainian', 'polish', 'hmong', 'cambodian', 'thai', 'taiwanese', 'indonesian', 'malaysian', 'sri lankan', 'tamil', 'telugu', 'punjabi', 'gujarati', 'bengali', 'desi', 'global', 'first generation', 'first-gen', 'veterans', 'transfer', 'african', 'asian', 'black', 'latino', 'latina', 'latinx', 'hispanic', 'indian', 'pakistani', 'chinese', 'korean', 'vietnamese', 'filipino', 'japanese', 'arab', 'caribbean', 'nigerian', 'haitian', 'native', 'international', 'multicultural', 'lgbtq', 'pride', 'queer', 'women', 'cultural', 'culture', 'heritage']],
  ['Community & Social', ['leaders', 'girls', 'men', 'social', 'community', 'friends', 'mentoring', 'mentors', 'leadership', 'ambassadors']],
  ['Volunteer & Service', ['pantry', 'food bank', 'service', 'volunteer', 'volunteers', 'habitat', 'charity', 'relief', 'outreach', 'red cross', 'unicef', 'circle k', 'rotaract', 'humanitarian']],
  ['Faith & Spirituality', ['christian', 'christ', 'catholic', 'baptist', 'methodist', 'muslim', 'islamic', 'jewish', 'hillel', 'chabad', 'hindu', 'sikh', 'buddhist', 'bible', 'faith', 'ministry', 'ministries', 'gospel', 'cru', 'intervarsity', 'church', 'fellowship']],
  ['Greek Life', ['fraternity', 'sorority', 'panhellenic', 'interfraternity', 'pan-hellenic']],
  ['Sports & Fitness', ['sport', 'sports', 'club sport', 'soccer', 'basketball', 'volleyball', 'baseball', 'softball', 'lacrosse', 'rugby', 'hockey', 'tennis', 'swim', 'swimming', 'running', 'climbing', 'cycling', 'fitness', 'yoga', 'martial arts', 'karate', 'jiu-jitsu', 'boxing', 'fencing', 'ultimate', 'golf', 'esports', 'outdoors', 'hiking', 'skate', 'equestrian', 'archery', 'quidditch']],
  ['Gaming & Hobbies', ['mahjong', 'culinary', 'pokémon', 'puzzle', 'cards', 'trading cards', 'lego', 'cosplay', 'birding', 'thrifting', 'gaming', 'games', 'game', 'esports', 'chess', 'anime', 'manga', 'dungeons', 'tabletop', 'pokemon', 'cooking', 'baking', 'gardening', 'book', 'books', 'reading', 'film', 'cars', 'fishing', 'magic']],
  ['Education', ['education', 'teaching', 'teachers', 'tutoring', 'tutors']],
  ['Graduate Students', ['graduate', 'grad', 'phd', 'doctoral', 'mba']],
]

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const KEYWORD_PATTERNS: [InterestGroup, RegExp][] = NAME_KEYWORDS.map(([group, words]) => [
  group,
  // "s?" also matches plurals: "Entrepreneur" matches "Entrepreneurs".
  new RegExp(`(^|[^a-z0-9])(${words.map(escapeRegExp).join('|')})s?($|[^a-z0-9])`, 'i'),
])

/** Which interest groups a club belongs to: its NinerEngage categories first, then words in its name. */
export function interestsFor(name: string, categories: string[]): InterestGroup[] {
  const groups = new Set<InterestGroup>()
  for (const category of categories) {
    for (const group of CATEGORY_GROUPS[category.trim()] ?? []) groups.add(group)
  }
  for (const [group, pattern] of KEYWORD_PATTERNS) {
    if (pattern.test(name)) groups.add(group)
  }
  // Keep the order of INTEREST_GROUPS so chips always show in the same order.
  return INTEREST_GROUPS.filter((g) => groups.has(g))
}
