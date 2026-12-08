/** The add/edit form for one profile item, in a dialog. */
import { useRef, useState, type FormEvent } from 'react'
import {
  normalizeSectionInput,
  validateSectionInput,
  type FieldErrors,
  type SectionInputs,
  type SectionItem,
  type SectionKey,
} from '../../../shared/profile'
import { ApiRequestError } from '../../lib/storage'
import { useStore } from '../../store/hooks'
import { CheckboxField, MonthField, SelectField, SkillTagInput, TextArea, TextField } from './fields'
import { Modal } from './Modal'
import { formValues, itemName, SECTIONS } from './sections'

interface Props<K extends SectionKey> {
  section: K
  /** Editing this item. Left out when adding. */
  item?: SectionItem<K>
  /** Starting values for a new item (education is pre-filled from the student's program). */
  initial?: Partial<SectionInputs[K]>
  onClose: () => void
  /** Skill names to suggest while typing. */
  suggestions: string[]
  /** "Associated with" choices: experience and education entries. */
  associations: { value: string; label: string }[]
}

export function ItemForm<K extends SectionKey>({ section, item, initial, onClose, suggestions, associations }: Props<K>) {
  const { saveProfileItem, deleteProfileItem, now } = useStore()
  const config = SECTIONS[section]
  const [values, setValues] = useState<Record<string, unknown>>(() => ({ ...formValues(section, item), ...initial }) as unknown as Record<string, unknown>)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  const set = (name: string) => (value: unknown) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => {
      if (!e[name]) return e
      const { [name]: _gone, ...rest } = e
      return rest
    })
  }

  /** Moves focus to the first field with a problem, so keyboard and screen reader users land on it. */
  function focusFirstError(found: FieldErrors) {
    const first = config.fields.find((f) => found[f.name])
    if (!first) return
    const el = form.current?.querySelector<HTMLElement>(`[name="${first.name}"], [name="${first.name}-month"]`)
    el?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const input = normalizeSectionInput(section, values)
    const found = validateSectionInput(section, input)
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length > 0) {
      focusFirstError(found)
      return
    }
    setBusy(true)
    try {
      await saveProfileItem(section, input, item?.id)
      onClose()
    } catch (err) {
      const fieldErrors = err instanceof ApiRequestError ? (err.fieldErrors as FieldErrors | undefined) : undefined
      if (fieldErrors) {
        setErrors(fieldErrors)
        focusFirstError(fieldErrors)
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      }
      setBusy(false)
    }
  }

  async function remove() {
    if (!item) return
    if (!window.confirm(`Delete "${itemName(section, item)}" from your profile? This can't be undone.`)) return
    setBusy(true)
    try {
      await deleteProfileItem(section, item.id)
      onClose()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  const current = values.current === true
  const ownLink = item ? `${section}:${item.id}` : ''

  return (
    <Modal title={`${item ? 'Edit' : 'Add'} ${config.singular}`} onClose={onClose} wide>
      <form ref={form} className="pf-form" onSubmit={submit} noValidate>
        <div className="np-modal-body">
          <p className="pf-hint">* Required</p>
          {config.fields.map((f) => {
            const error = errors[f.name]
            switch (f.kind) {
              case 'text':
                return <TextField key={f.name} name={f.name} label={f.label} required={f.required} placeholder={f.placeholder} type={f.type} error={error} value={String(values[f.name] ?? '')} onChange={set(f.name)} />
              case 'textarea':
                return <TextArea key={f.name} name={f.name} label={f.label} hint={f.hint} error={error} value={String(values[f.name] ?? '')} onChange={set(f.name)} />
              case 'select':
                return <SelectField key={f.name} name={f.name} label={f.label} options={f.options} error={error} value={String(values[f.name] ?? '')} onChange={set(f.name)} />
              case 'current':
                return <CheckboxField key={f.name} name={f.name} label={f.label} checked={current} onChange={set('current')} />
              case 'month':
                if (f.endOfCurrent && current) return null
                return <MonthField key={f.name} name={f.name} label={f.label} required={f.required} error={error} value={String(values[f.name] ?? '')} onChange={set(f.name)} now={now} />
              case 'skills':
                return <SkillTagInput key={f.name} name={f.name} label={f.label} error={error} value={(values.skills as string[]) ?? []} onChange={set('skills')} suggestions={suggestions} />
              case 'association':
                return (
                  <SelectField
                    key={f.name}
                    name={f.name}
                    label={f.label}
                    placeholder="None"
                    options={associations.filter((a) => a.value !== ownLink)}
                    error={error}
                    value={String(values.associatedWith ?? '')}
                    onChange={set('associatedWith')}
                  />
                )
            }
          })}
          {formError && <p className="pf-form-error" role="alert">{formError}</p>}
        </div>
        <div className="np-modal-foot">
          {item && (
            <button type="button" className="np-button danger" onClick={remove} disabled={busy}>
              Delete {config.singular}
            </button>
          )}
          <span className="pf-spacer" />
          <button type="button" className="np-button secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="np-button primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}
