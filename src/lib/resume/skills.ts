/** Finds skills in resume text with the same keyword matcher the course catalog uses. */
import { RESUME_SKILL_KEYWORDS, SKILL_KEYWORDS } from '../../data/catalog/skill-keywords'
import { cleanSkillNames, sameSkill } from '../../../shared/profile'
import { tagSkills } from '../catalog/skills'

const RESUME_MAP = [...RESUME_SKILL_KEYWORDS, ...SKILL_KEYWORDS]

/** Skills mentioned in the resume, once each (ignoring case), tools first. */
export function findResumeSkills(text: string): string[] {
  return cleanSkillNames(tagSkills(text, RESUME_MAP))
}

export interface FoundSkill {
  name: string
  /** The student already has it, so it starts unchecked. */
  alreadyAdded: boolean
}

/** Found skills, marked "Already added" when the student has them (from any source). */
export function reviewResumeSkills(found: string[], have: string[]): FoundSkill[] {
  return found.map((name) => ({ name, alreadyAdded: have.some((h) => sameSkill(h, name)) }))
}
