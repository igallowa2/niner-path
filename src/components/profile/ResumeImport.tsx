/**
 * "Import skills from resume": reads a PDF or Word file in the browser, finds skills by keyword,
 * and lets the student pick which ones to add. The file is never uploaded or saved.
 */
import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { readResumeText, RESUME_ACCEPT, ResumeError } from '../../lib/resume/extract'
import { findResumeSkills, reviewResumeSkills, type FoundSkill } from '../../lib/resume/skills'
import { Modal } from './Modal'

type Step =
  | { kind: 'pick'; error: string }
  | { kind: 'reading'; fileName: string }
  | { kind: 'review'; fileName: string; found: FoundSkill[] }

interface Props {
  /** Everything the student already has, from every source. */
  have: string[]
  onClose: () => void
  /** Saves the picked skills; returns how many were new. */
  onAdd: (names: string[]) => Promise<number>
}

export const PRIVACY_NOTE = "Your resume is read on this device only. It isn't uploaded or saved. Only the skills you choose are added to your profile."

export function ResumeImport({ have, onClose, onAdd }: Props) {
  const inputId = useId()
  const [step, setStep] = useState<Step>({ kind: 'pick', error: '' })
  const [checked, setChecked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same file can be picked again
    if (!file) return
    setStep({ kind: 'reading', fileName: file.name })
    try {
      const text = await readResumeText(file)
      const found = reviewResumeSkills(findResumeSkills(text), have)
      setChecked(found.filter((f) => !f.alreadyAdded).map((f) => f.name))
      setStep({ kind: 'review', fileName: file.name, found })
    } catch (err) {
      setStep({ kind: 'pick', error: err instanceof ResumeError ? err.message : "We couldn't read that file. Try a different copy of your resume." })
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (checked.length === 0) return
    setSaving(true)
    setSaveError('')
    try {
      await onAdd(checked)
      onClose()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setSaving(false)
    }
  }

  const toggle = (name: string) => setChecked((c) => (c.includes(name) ? c.filter((n) => n !== name) : [...c, name]))

  return (
    <Modal title="Import skills from resume" onClose={onClose} wide>
      {step.kind !== 'review' ? (
        <div className="np-modal-body">
          <p className="pf-privacy">{PRIVACY_NOTE}</p>
          <div className="pf-field">
            <label htmlFor={inputId}>Choose your resume (PDF or Word .docx, up to 5 MB)</label>
            <input id={inputId} type="file" accept={RESUME_ACCEPT} onChange={pick} disabled={step.kind === 'reading'} />
          </div>
          {step.kind === 'reading' && <p role="status" className="pf-hint">Reading {step.fileName}…</p>}
          {step.kind === 'pick' && step.error && <p role="alert" className="pf-form-error">{step.error}</p>}
        </div>
      ) : step.found.length === 0 ? (
        <>
          <div className="np-modal-body">
            <div className="card-empty">
              <p>
                We didn't find any skills we know in {step.fileName}. You can still add skills yourself in the Skills section.
              </p>
            </div>
          </div>
          <div className="np-modal-foot">
            <span className="pf-spacer" />
            <button type="button" className="np-button secondary" onClick={() => setStep({ kind: 'pick', error: '' })}>Try another file</button>
            <button type="button" className="np-button primary" onClick={onClose}>Done</button>
          </div>
        </>
      ) : (
        <form onSubmit={add}>
          <div className="np-modal-body">
            <fieldset className="pf-review">
              <legend>
                We found {step.found.length} {step.found.length === 1 ? 'skill' : 'skills'} in {step.fileName}. Pick the ones to add.
              </legend>
              <ul className="pf-review-list">
                {step.found.map((f) => (
                  <li key={f.name}>
                    <label className={`pf-check${f.alreadyAdded ? ' done' : ''}`}>
                      <input type="checkbox" checked={checked.includes(f.name)} disabled={f.alreadyAdded} onChange={() => toggle(f.name)} />
                      {f.name}
                      {f.alreadyAdded && <>{' '}<span className="pf-badge muted">Already added</span></>}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            <p className="pf-hint">These are matched by keyword, so double-check them before adding.</p>
            {saveError && <p role="alert" className="pf-form-error">{saveError}</p>}
          </div>
          <div className="np-modal-foot">
            <button type="button" className="np-button secondary" onClick={() => setStep({ kind: 'pick', error: '' })}>Choose another file</button>
            <span className="pf-spacer" />
            <button type="button" className="np-button secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="np-button primary" disabled={checked.length === 0 || saving}>
              {saving ? 'Adding…' : `Add ${checked.length} ${checked.length === 1 ? 'skill' : 'skills'}`}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
