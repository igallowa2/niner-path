/** Tags text (course descriptions, resumes) with skills from the keyword map in src/data/catalog/skill-keywords.ts. */
import { SKILL_KEYWORDS, type SkillDefinition } from '../../data/catalog/skill-keywords'

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whole-word pattern for a keyword. "+", "#" and "." count as part of a name, so "C" wouldn't
 * match inside "C++", "Java" doesn't match "JavaScript", and "Git" doesn't match "GitHub".
 *   "statistic*"        -> statistic, statistics, statistical, ...
 *   "supply and demand" -> any spaces between the words
 *   "C++", "C#", ".NET" -> the symbols are matched as written
 */
function keywordRegex(keyword: string, exactCase = false): RegExp {
  const wildcard = keyword.endsWith('*')
  const word = wildcard ? keyword.slice(0, -1) : keyword
  const body = escape(word).replace(/\s+/g, '\\s+')
  // One-letter names (like R) also skip "R." and "R&D", which are usually initials or other words.
  const short = word.length === 1
  const before = short ? '(?<![\\w+#&./-])' : '(?<![\\w+#])'
  const after = short ? '(?![\\w+#&.])' : '(?![\\w+#])'
  return new RegExp(`${before}${body}${wildcard ? '\\w*' : ''}${after}`, exactCase ? '' : 'i')
}

function mentions(skill: SkillDefinition, text: string): boolean {
  return (
    skill.keywords.some((k) => keywordRegex(k).test(text)) ||
    (skill.exactCaseKeywords ?? []).some((k) => keywordRegex(k, true).test(text))
  )
}

/** Skill names whose keywords appear in the text, in the map's order. */
export function tagSkills(text: string, map: SkillDefinition[] = SKILL_KEYWORDS): string[] {
  return map.filter((skill) => mentions(skill, text)).map((s) => s.name)
}

/** The O*NET element for a skill name (for linking to job skills). */
export function onetFor(name: string, map: SkillDefinition[] = SKILL_KEYWORDS): SkillDefinition['onet'] | undefined {
  return map.find((s) => s.name === name)?.onet
}
