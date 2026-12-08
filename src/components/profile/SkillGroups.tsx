/** Every skill the student has, grouped by where it came from (My Profile and Skill Builder). */
import type { SkillEntry, SkillGroup } from '../../store/selectors'
import { canRemove, GROUP_TITLES } from './profileHelpers'

const ORDER: SkillGroup[] = ['manual', 'resume', 'items', 'courses']

/** Sources to show under a skill, leaving out the group it's already listed under. */
function sourceLine(entry: SkillEntry): string {
  const hidden = entry.group === 'manual' ? 'Added by you' : entry.group === 'resume' ? 'Your resume' : ''
  return entry.sources.filter((s) => s !== hidden).join(' · ')
}

interface Props {
  entries: SkillEntry[]
  /** Shows Remove buttons on skills the student added (or imported). */
  onRemove?: (entry: SkillEntry) => void
  headingLevel?: 'h3' | 'h4'
}

export function SkillGroups({ entries, onRemove, headingLevel: Heading = 'h3' }: Props) {
  return (
    <div className="pf-skill-groups">
      {ORDER.map((group) => {
        const list = entries.filter((e) => e.group === group)
        if (list.length === 0) return null
        return (
          <div key={group} className="pf-skill-group">
            <Heading className="pf-skill-group-title">{GROUP_TITLES[group]}</Heading>
            <ul className="pf-skill-list" aria-label={GROUP_TITLES[group]}>
              {list.map((entry) => {
                const sources = sourceLine(entry)
                return (
                  <li key={entry.name}>
                    <span className={`pf-skill-tag ${group}`}>{entry.name}</span>
                    {sources && <span className="pf-skill-sources">{sources}</span>}
                    {onRemove && canRemove(entry) && (
                      <button type="button" className="link-btn" aria-label={`Remove ${entry.name}`} onClick={() => onRemove(entry)}>
                        Remove
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
