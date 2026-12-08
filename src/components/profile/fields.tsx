/** Labeled form fields for the profile forms. Each shows its error message under it. */
import { useId, useState, type KeyboardEvent } from 'react'
import { cleanSkillNames, sameSkill } from '../../../shared/profile'
import { MONTH_NAMES } from '../../lib/monthYear'

interface Base {
  /** Field name, also used for error messages and focusing. */
  name: string
  label: string
  error?: string
  required?: boolean
  hint?: string
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  return (
    <>
      {hint && <p className="pf-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="pf-error" id={`${id}-error`}>{error}</p>}
    </>
  )
}

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
}

function Label({ htmlFor, label, required }: { htmlFor: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={htmlFor}>
      {label}
      {required && <span aria-hidden="true"> *</span>}
    </label>
  )
}

export function TextField({ name, label, error, required, hint, value, onChange, type = 'text', placeholder, list }: Base & {
  value: string
  onChange: (v: string) => void
  type?: 'text' | 'url'
  placeholder?: string
  list?: string
}) {
  const id = useId()
  return (
    <div className={`pf-field${error ? ' has-error' : ''}`}>
      <Label htmlFor={id} label={label} required={required} />
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        list={list}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        onChange={(e) => onChange(e.target.value)}
      />
      <Message id={id} error={error} hint={hint} />
    </div>
  )
}

export function TextArea({ name, label, error, hint, value, onChange }: Base & { value: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <div className={`pf-field${error ? ' has-error' : ''}`}>
      <Label htmlFor={id} label={label} />
      <textarea
        id={id}
        name={name}
        rows={4}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        onChange={(e) => onChange(e.target.value)}
      />
      <Message id={id} error={error} hint={hint} />
    </div>
  )
}

export function SelectField({ name, label, error, required, value, onChange, options, placeholder = 'Please select' }: Base & {
  value: string
  onChange: (v: string) => void
  options: readonly (string | { value: string; label: string })[]
  placeholder?: string
}) {
  const id = useId()
  return (
    <div className={`pf-field${error ? ' has-error' : ''}`}>
      <Label htmlFor={id} label={label} required={required} />
      <select
        id={id}
        name={name}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error)}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return <option key={opt.value} value={opt.value}>{opt.label}</option>
        })}
      </select>
      <Message id={id} error={error} />
    </div>
  )
}

export function CheckboxField({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="pf-check">
      <input type="checkbox" name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

/**
 * Month and year as two dropdowns. The value is "YYYY-MM"; while only one part is picked it's
 * "YYYY-" or "-MM", which the form's check reports as "Pick a month and year."
 */
export function MonthField({ name, label, error, required, value, onChange, disabled = false, now }: Base & {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  now: Date
}) {
  const id = useId()
  const [year = '', month = ''] = value ? value.split('-') : []
  const thisYear = now.getFullYear()
  const years = Array.from({ length: thisYear + 7 - 1970 }, (_, i) => String(thisYear + 6 - i))
  const set = (y: string, m: string) => onChange(y || m ? `${y}-${m}` : '')
  return (
    <fieldset className={`pf-field pf-month${error ? ' has-error' : ''}`} disabled={disabled} aria-describedby={describedBy(id, error)}>
      <legend>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </legend>
      <div className="pf-month-row">
        <select
          name={`${name}-month`}
          aria-label={`${label} month`}
          value={month}
          aria-invalid={error ? true : undefined}
          onChange={(e) => set(year, e.target.value)}
        >
          <option value="">Month</option>
          {MONTH_NAMES.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
        </select>
        <select
          name={`${name}-year`}
          aria-label={`${label} year`}
          value={year}
          aria-invalid={error ? true : undefined}
          onChange={(e) => set(e.target.value, month)}
        >
          <option value="">Year</option>
          {years.map((y) => <option key={y}>{y}</option>)}
        </select>
      </div>
      <Message id={id} error={error} />
    </fieldset>
  )
}

/** Type a skill and press Enter (or a comma) to add it as a tag. Suggestions come from `suggestions`. */
export function SkillTagInput({ name, label, error, value, onChange, suggestions }: Base & {
  value: string[]
  onChange: (v: string[]) => void
  suggestions: string[]
}) {
  const id = useId()
  const listId = `${id}-suggestions`
  const [draft, setDraft] = useState('')

  function add() {
    const next = cleanSkillNames([...value, ...draft.split(',')])
    onChange(next)
    setDraft('')
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      if (draft.trim()) add()
    } else if (e.key === 'Backspace' && !draft && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className={`pf-field${error ? ' has-error' : ''}`}>
      <Label htmlFor={id} label={label} />
      {value.length > 0 && (
        <ul className="pf-tags" aria-label={`${label} added`}>
          {value.map((skill) => (
            <li key={skill}>
              {skill}
              <button type="button" aria-label={`Remove ${skill}`} onClick={() => onChange(value.filter((s) => !sameSkill(s, skill)))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="pf-tag-row">
        <input
          id={id}
          name={name}
          value={draft}
          list={listId}
          placeholder="e.g. SQL"
          aria-describedby={describedBy(id, error, 'Press Enter to add each skill.')}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="np-button secondary" onClick={add} disabled={!draft.trim()}>Add</button>
      </div>
      <datalist id={listId}>
        {suggestions.filter((s) => !value.some((v) => sameSkill(v, s))).map((s) => <option key={s} value={s} />)}
      </datalist>
      <Message id={id} error={error} hint="Press Enter to add each skill." />
    </div>
  )
}
