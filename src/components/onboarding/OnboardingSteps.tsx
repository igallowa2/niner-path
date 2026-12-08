import { useState, type ChangeEvent, type ReactNode } from 'react'
import { catalogYearOptions, displayName, GRADUATION_TERMS, graduationYearOptions, type OnboardingAnswers } from '../../lib/onboarding'
import { INDUSTRY_OPTIONS, JOB_TYPE_OPTIONS, MAX_RESUME_BYTES, SUGGESTED_SKILLS, UPDATE_OPTIONS } from './steps'

type Update = <K extends keyof OnboardingAnswers>(key: K, value: OnboardingAnswers[K]) => void

interface StepProps {
  answers: OnboardingAnswers
  update: Update
}

function toggled(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item]
}

/** A row of toggle chips. Selected chips get a checkmark and aria-pressed. */
function Chips({ options, selected, onToggle, label }: { options: string[]; selected: string[]; onToggle: (item: string) => void; label: string }) {
  return (
    <div className="onboarding-chips" role="group" aria-label={label}>
      {options.map((item) => {
        const on = selected.includes(item)
        return (
          <button key={item} type="button" className={on ? 'selected' : ''} aria-pressed={on} onClick={() => onToggle(item)}>
            {on && <span aria-hidden="true">✓</span>}
            {item}
          </button>
        )
      })}
    </div>
  )
}

interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  autoComplete?: string
  type?: string
  wide?: boolean
  readOnly?: boolean
  hint?: ReactNode
}

function Field({ label, value, onChange, placeholder, required, autoComplete, type = 'text', wide, readOnly, hint }: FieldProps) {
  return (
    <label className={`onboarding-field${wide ? ' wide' : ''}`}>
      <span>{label}{required && ' *'}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        aria-required={required || undefined}
        autoComplete={autoComplete}
        readOnly={readOnly}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function AccountStep({ answers, update }: StepProps) {
  return (
    <div className="onboarding-form two-col">
      <Field label="First name" required autoComplete="given-name" placeholder="First name" value={answers.firstName} onChange={(v) => update('firstName', v)} />
      <Field label="Last name" required autoComplete="family-name" placeholder="Last name" value={answers.lastName} onChange={(v) => update('lastName', v)} />
      <Field label="Preferred name" autoComplete="nickname" placeholder="What should we call you?" value={answers.preferredName} onChange={(v) => update('preferredName', v)} />
      <Field label="UNC Charlotte email" required type="email" autoComplete="email" placeholder="name@charlotte.edu" value={answers.email} onChange={(v) => update('email', v)} />
    </div>
  )
}

export function StudiesStep({ answers, update }: StepProps) {
  // Graduation is picked as a term and a year, and saved together as e.g. "December 2026".
  const [savedMonth = '', savedYear = ''] = answers.graduationTerm.split(' ')
  const [month, setMonth] = useState(savedMonth)
  const [year, setYear] = useState(savedYear)
  const years = graduationYearOptions().map(String)
  if (savedYear && !years.includes(savedYear)) years.unshift(savedYear) // keep an older saved year selectable
  const catalogYears = catalogYearOptions()
  if (answers.catalogYear && !catalogYears.includes(answers.catalogYear)) catalogYears.push(answers.catalogYear)

  function pickGraduation(nextMonth: string, nextYear: string) {
    setMonth(nextMonth)
    setYear(nextYear)
    update('graduationTerm', nextMonth && nextYear ? `${nextMonth} ${nextYear}` : '')
  }

  return (
    <div className="onboarding-form two-col">
      <Field label="Major" required placeholder="e.g. Economics" value={answers.major} onChange={(v) => update('major', v)} />
      <Field label="Minor" placeholder="Optional" value={answers.minor} onChange={(v) => update('minor', v)} />
      <label className="onboarding-field">
        <span>Catalog year</span>
        <select value={answers.catalogYear} onChange={(e) => update('catalogYear', e.target.value)}>
          <option value="">Select catalog year</option>
          {catalogYears.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
      <fieldset className="onboarding-field onboarding-fieldset">
        <legend>Expected graduation *</legend>
        <div className="onboarding-select-pair">
          <select aria-label="Graduation term" aria-required="true" value={month} onChange={(e) => pickGraduation(e.target.value, year)}>
            <option value="">Term</option>
            {GRADUATION_TERMS.map((t) => <option key={t.month} value={t.month}>{t.label}</option>)}
          </select>
          <select aria-label="Graduation year" aria-required="true" value={year} onChange={(e) => pickGraduation(month, e.target.value)}>
            <option value="">Year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </fieldset>
      <Field label="University" wide readOnly value={answers.university} onChange={() => {}} />
    </div>
  )
}

export function SkillsStep({ answers, update }: StepProps) {
  const [skill, setSkill] = useState('')

  function addSkill() {
    const next = skill.trim()
    if (next && !answers.skills.some((s) => s.toLowerCase() === next.toLowerCase())) update('skills', [...answers.skills, next])
    setSkill('')
  }

  return (
    <div className="onboarding-section">
      <div className="onboarding-field">
        <label htmlFor="onboarding-skill-input" className="onboarding-field-title">Add your skills</label>
        <div className="onboarding-add">
          <input
            id="onboarding-skill-input"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addSkill()
              }
            }}
            placeholder="Try Excel, writing or Python"
          />
          <button type="button" onClick={addSkill}>Add</button>
        </div>
      </div>

      {answers.skills.length > 0 && (
        <ul className="onboarding-skill-list" aria-label="Your skills">
          {answers.skills.map((item) => (
            <li key={item}>
              {item}
              <button type="button" aria-label={`Remove ${item}`} onClick={() => update('skills', answers.skills.filter((s) => s !== item))}>×</button>
            </li>
          ))}
        </ul>
      )}

      <div className="onboarding-suggestion">
        <strong>Popular with {answers.major.trim() || 'UNC Charlotte'} students</strong>
        <Chips label="Suggested skills" options={SUGGESTED_SKILLS} selected={answers.skills} onToggle={(item) => update('skills', toggled(answers.skills, item))} />
      </div>
    </div>
  )
}

export function ExperienceStep({ answers, update, onError }: StepProps & { onError: (message: string) => void }) {
  function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still triggers a change
    if (!file) return
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) return onError('Your resume must be a PDF.')
    if (file.size > MAX_RESUME_BYTES) return onError('Your resume must be 5 MB or smaller.')
    onError('')
    update('resumeName', file.name)
  }

  return (
    <div className="onboarding-section">
      <Field
        label="Most recent experience"
        placeholder="Role, project, club or volunteer experience"
        value={answers.experience}
        onChange={(v) => update('experience', v)}
      />
      <label className="onboarding-upload">
        <span aria-hidden="true">PDF</span>
        <div>
          <strong>{answers.resumeName || 'Upload your resume'}</strong>
          <small>PDF · Maximum 5 MB</small>
        </div>
        <input type="file" accept=".pdf,application/pdf" onChange={chooseFile} aria-label={answers.resumeName ? `Replace resume ${answers.resumeName}` : 'Upload your resume (PDF, up to 5 MB)'} />
        <b aria-hidden="true">{answers.resumeName ? 'Replace' : 'Browse'}</b>
      </label>
      <button
        type="button"
        className="onboarding-skip-link"
        onClick={() => {
          update('experience', '')
          update('resumeName', '')
        }}
      >
        I’ll add experience later
      </button>
    </div>
  )
}

/**
 * Roles and locations are typed as comma-separated text. The text is kept as typed
 * (so "Data Analyst, " doesn't lose its comma) and turned into a list by the parent on Continue.
 */
export function GoalsStep({ answers, update, rolesText, setRolesText, locationsText, setLocationsText }: StepProps & {
  rolesText: string
  setRolesText: (text: string) => void
  locationsText: string
  setLocationsText: (text: string) => void
}) {
  return (
    <div className="onboarding-section">
      <Field
        label="Roles you’re interested in"
        required
        placeholder="Data Analyst, Financial Analyst"
        value={rolesText}
        onChange={setRolesText}
        hint="Separate multiple roles with commas."
      />
      <div>
        <strong className="onboarding-label">What kind of opportunity?</strong>
        <Chips label="What kind of opportunity?" options={JOB_TYPE_OPTIONS} selected={answers.jobTypes} onToggle={(item) => update('jobTypes', toggled(answers.jobTypes, item))} />
      </div>
      <div>
        <strong className="onboarding-label">Industries that interest you</strong>
        <Chips label="Industries that interest you" options={INDUSTRY_OPTIONS} selected={answers.industries} onToggle={(item) => update('industries', toggled(answers.industries, item))} />
      </div>
      <Field label="Preferred location" placeholder="Charlotte, NC" autoComplete="address-level2" value={locationsText} onChange={setLocationsText} />
    </div>
  )
}

export function InterestsStep({ answers, update }: StepProps) {
  const name = displayName(answers)
  const goal = answers.targetRoles[0] || 'career'
  return (
    <div className="onboarding-section">
      <div>
        <strong className="onboarding-label">Keep me updated about</strong>
        <Chips label="Keep me updated about" options={UPDATE_OPTIONS} selected={answers.updates} onToggle={(item) => update('updates', toggled(answers.updates, item))} />
      </div>
      <div className="onboarding-summary">
        <span aria-hidden="true">NP</span>
        <div>
          <strong>Your path is ready{name ? `, ${name}` : ''}.</strong>
          <p>
            We’ll start with guidance for your {answers.major.trim() || 'chosen'} studies and {goal} goal. You can tune your preferences at any time.
          </p>
        </div>
      </div>
      <label className="onboarding-consent">
        <input type="checkbox" checked={answers.emailUpdates} onChange={(e) => update('emailUpdates', e.target.checked)} />
        <span>Send me occasional personalized updates. I can unsubscribe at any time.</span>
      </label>
    </div>
  )
}
