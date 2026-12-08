/** Small display pieces shared by the profile sections. */
import { useId, useState, type ReactNode } from 'react'

/** Long text shows 2 lines with "more"; line breaks (bullets) are kept. */
export function CollapsibleText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!text) return null
  const long = text.length > 160 || text.split('\n').length > 2
  return (
    <div className="pf-text-wrap">
      <p id={id} className={`pf-text${long && !open ? ' clamped' : ''}`}>{text}</p>
      {long && (
        <button type="button" className="pf-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? 'less' : '…more'}
        </button>
      )}
    </div>
  )
}

/** "JavaScript, Workflow Automation and +2 skills". The count opens the full list. */
export function ItemSkills({ skills }: { skills: string[] }) {
  const [open, setOpen] = useState(false)
  if (skills.length === 0) return null
  const rest = skills.length - 2
  let text: ReactNode
  if (open || rest <= 0) {
    text = skills.length === 1 ? skills[0] : `${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}`
  } else {
    text = (
      <>
        {skills.slice(0, 2).join(', ')} and{' '}
        <button type="button" className="pf-more" aria-expanded={false} onClick={() => setOpen(true)}>
          +{rest} {rest === 1 ? 'skill' : 'skills'}
        </button>
      </>
    )
  }
  return (
    <p className="pf-item-skills">
      <span className="pf-skill-mark" aria-hidden="true">◆</span>
      <span className="sr-only">Skills: </span>
      {text}
      {open && rest > 0 && (
        <>
          {' '}
          <button type="button" className="pf-more" aria-expanded onClick={() => setOpen(false)}>show less</button>
        </>
      )}
    </p>
  )
}

/** A square with the first letter of a name (no logos). */
export function Initial({ name }: { name: string }) {
  return <span className="pf-initial" aria-hidden="true">{(name.trim()[0] ?? '?').toUpperCase()}</span>
}

export function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

export function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

interface SectionCardProps {
  id: string
  title: string
  count: number
  /** "experience" -> "Add experience" / "Edit experience" */
  singular: string
  editing: boolean
  onAdd: () => void
  onToggleEdit: () => void
  children: ReactNode
}

/** A profile section: title, count, + (add) and pencil (edit mode) buttons. */
export function SectionCard({ id, title, count, singular, editing, onAdd, onToggleEdit, children }: SectionCardProps) {
  return (
    <section className="dash-card pf-section" aria-labelledby={id}>
      <div className="pf-section-head">
        <h2 id={id}>{title}</h2>
        <span className="pf-count">{count === 1 ? '1 item' : `${count} items`}</span>
        <span className="pf-spacer" />
        <button type="button" className="icon-button" aria-label={`Add ${singular}`} onClick={onAdd}>
          <PlusIcon />
        </button>
        {count > 0 && (
          <button
            type="button"
            className={`icon-button${editing ? ' active' : ''}`}
            aria-label={`Edit ${title.toLowerCase()}`}
            aria-pressed={editing}
            onClick={onToggleEdit}
          >
            <PencilIcon />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
