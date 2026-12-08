import { useEffect, useRef, useState } from 'react'
import brandMark from '../../assets/brand-mark.svg'
import {
  completeOnboarding,
  EMPTY_ANSWERS,
  loadSavedOnboarding,
  saveOnboardingDraft,
  splitList,
  type OnboardingAnswers,
} from '../../lib/onboarding'
import './Onboarding.css'
import { AccountStep, ExperienceStep, GoalsStep, InterestsStep, SkillsStep, StudiesStep } from './OnboardingSteps'
import { STEPS } from './steps'

interface Props {
  /** Called after "Go to my dashboard", once the answers are saved and marked complete. */
  onFinish: (answers: OnboardingAnswers) => void
  /** "Exit preview": leave without saving. Only shown when editing a finished profile. */
  onExit: () => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What's missing on this step, or '' if the student can continue. Same rules as the Figma prototype. */
function stepError(step: number, a: OnboardingAnswers): string {
  if (step === 0) {
    if (!a.firstName.trim() || !a.lastName.trim() || !a.email.trim()) return 'Add your name and university email to continue.'
    if (!EMAIL_PATTERN.test(a.email.trim())) return 'Enter a valid email address, like name@charlotte.edu.'
  }
  if (step === 1 && (!a.major.trim() || !a.graduationTerm.trim())) return 'Add your major and expected graduation term.'
  if (step === 2 && a.skills.length === 0) return 'Add at least one skill to continue.'
  if (step === 4 && a.targetRoles.length === 0) return 'Add at least one role you’re working toward.'
  return ''
}

/** The 6-step onboarding flow (issue #11), built from the Figma Make file "Onboarding User Flow". */
export function Onboarding({ onFinish, onExit }: Props) {
  // A finished student is editing their profile; otherwise this is first-time onboarding.
  const [saved] = useState(loadSavedOnboarding)
  const editing = Boolean(saved?.completedAt)
  const [step, setStep] = useState(editing ? 0 : saved?.currentStep ?? 0)
  const [answers, setAnswers] = useState<OnboardingAnswers>(saved?.answers ?? EMPTY_ANSWERS)
  const [rolesText, setRolesText] = useState(() => answers.targetRoles.join(', '))
  const [locationsText, setLocationsText] = useState(() => answers.locations.join(', '))
  const [error, setError] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  // Move keyboard and screen reader focus to the new step's heading (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  // First-time onboarding is saved as they go, so a refresh reopens the same step.
  // Edits to a finished profile are only saved when they click "Go to my dashboard".
  useEffect(() => {
    if (editing) return
    saveOnboardingDraft({ ...answers, targetRoles: splitList(rolesText), locations: splitList(locationsText) }, step)
  }, [editing, answers, step, rolesText, locationsText])

  function update<K extends keyof OnboardingAnswers>(key: K, value: OnboardingAnswers[K]) {
    setAnswers((current) => ({ ...current, [key]: value }))
  }

  function goTo(index: number) {
    setError('')
    setStep(index)
  }

  function next() {
    // Goals are typed as text; turn them into lists before checking.
    const current = step === 4 ? { ...answers, targetRoles: splitList(rolesText), locations: splitList(locationsText) } : answers
    if (step === 4) setAnswers(current)

    const problem = stepError(step, current)
    if (problem) return setError(problem)
    setError('')

    if (step < STEPS.length - 1) return setStep(step + 1)
    completeOnboarding(current) // if the browser blocks storage, the student still gets to the dashboard
    onFinish(current)
  }

  const { label, heading, subtitle } = STEPS[step]
  const isLast = step === STEPS.length - 1

  return (
    <div className="onboarding-shell">
      <header className="onboarding-top">
        <div className="onboarding-brand">
          <img src={brandMark} alt="" width={34} height={34} />
          <strong>Niner Path</strong>
        </div>
        {editing && <button type="button" onClick={onExit}>Exit preview</button>}
      </header>

      <div className="onboarding-layout">
        <aside className="onboarding-progress" aria-label="Onboarding steps">
          <p>SET UP YOUR PATH</p>
          <h2>A plan that grows with you.</h2>
          <ol className="onboarding-step-list">
            {STEPS.map((s, index) => {
              const state = index < step ? 'complete' : index === step ? 'active' : 'upcoming'
              return (
                <li key={s.label}>
                  <button
                    type="button"
                    className={state}
                    onClick={() => goTo(index)}
                    disabled={index > step}
                    aria-current={index === step ? 'step' : undefined}
                  >
                    <span aria-hidden="true">{state === 'complete' ? '✓' : index + 1}</span>
                    <div>
                      <strong>{s.label}</strong>
                      <small>{state === 'complete' ? 'Complete' : state === 'active' ? 'In progress' : 'Up next'}</small>
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="onboarding-assurance">
            <strong>Your information stays yours.</strong>
            <p>We use it only to personalize your academic and career guidance.</p>
          </div>
        </aside>

        <main className="onboarding-main">
          <div className="onboarding-card">
            <div className="onboarding-counter">
              <span>STEP {step + 1} OF {STEPS.length}</span>
              <div
                role="progressbar"
                aria-label="Onboarding progress"
                aria-valuemin={1}
                aria-valuemax={STEPS.length}
                aria-valuenow={step + 1}
                aria-valuetext={`Step ${step + 1} of ${STEPS.length}`}
              >
                <i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
              </div>
            </div>

            <div className="onboarding-heading">
              <span>{label}</span>
              <h1 ref={headingRef} tabIndex={-1}>{heading}</h1>
              <p>{subtitle}</p>
            </div>

            {step === 0 && <AccountStep answers={answers} update={update} />}
            {step === 1 && <StudiesStep answers={answers} update={update} />}
            {step === 2 && <SkillsStep answers={answers} update={update} />}
            {step === 3 && <ExperienceStep answers={answers} update={update} onError={setError} />}
            {step === 4 && (
              <GoalsStep
                answers={answers}
                update={update}
                rolesText={rolesText}
                setRolesText={setRolesText}
                locationsText={locationsText}
                setLocationsText={setLocationsText}
              />
            )}
            {step === 5 && <InterestsStep answers={answers} update={update} />}

            {error && <p className="onboarding-error" role="alert">{error}</p>}

            <footer className="onboarding-actions">
              {step > 0 ? (
                <button type="button" className="back" onClick={() => goTo(step - 1)}>← Back</button>
              ) : (
                <span />
              )}
              <button type="button" className="continue" onClick={next}>
                {isLast ? 'Go to my dashboard' : 'Continue'} <span aria-hidden="true">→</span>
              </button>
            </footer>
          </div>
          {/* TODO(team): link this to the real support contact once we have one. */}
          <p className="onboarding-help">Need help? <button type="button">Contact support</button></p>
        </main>
      </div>
    </div>
  )
}
