/**
 * My Profile (#/profile): Experience, Education, Licenses & certifications, Projects, Skills,
 * and Organizations, laid out like a LinkedIn profile in Niner Path's own style.
 * Everything except the onboarding answers is saved in the database (/api/profile).
 */
import { useState, type FormEvent, type ReactNode } from 'react'
import { sameSkill, validateSkillName, type SectionInputs, type SectionItem, type SectionKey } from '../../../shared/profile'
import { RESUME_SKILL_KEYWORDS, SKILL_KEYWORDS } from '../../data/catalog/skill-keywords'
import type { DegreeData } from '../../lib/catalog/data'
import { monthFromTerm } from '../../lib/monthYear'
import { loadOnboarding } from '../../lib/onboarding'
import { profileInitials, profileSummary } from '../../lib/profile'
import { useStore } from '../../store/hooks'
import { catalogOf, getSkillInventory, type SkillEntry } from '../../store/selectors'
import type { ProfileSlice } from '../../store/types'
import { ItemForm } from './ItemForm'
import { CertificationList, EducationList, ExperienceList, OrganizationList, ProjectList } from './ItemViews'
import { Modal } from './Modal'
import { SectionCard } from './parts'
import { ResumeImport } from './ResumeImport'
import { itemName, SECTIONS } from './sections'
import { SkillGroups } from './SkillGroups'
import '../dashboard/dashboard.css'
import './profile.css'

const DEGREE_NAMES: Record<string, string> = {
  'B.S.': 'Bachelor of Science (B.S.)',
  'B.A.': 'Bachelor of Arts (B.A.)',
  'B.S.B.A.': 'Bachelor of Science in Business Administration (B.S.B.A.)',
}

/** The first education entry, filled from onboarding and the program picked on My Degree. */
function educationStart(profile: ProfileSlice, degree: DegreeData): Partial<SectionInputs['education']> {
  const school = loadOnboarding()?.university?.trim() || 'UNC Charlotte'
  let degreeName = ''
  let field = profile.major
  if (degree.status === 'ready') {
    const summary = degree.majors.find((m) => m.name === degree.program.name)
    degreeName = summary?.degree ? DEGREE_NAMES[summary.degree] ?? summary.degree : ''
    // "Economics, Business Concentration, B.S." -> "Economics, Business Concentration"
    field = degree.program.name.replace(/,\s*[A-Z][A-Za-z.]*\.$/, '').trim() || field
  }
  return { school, degree: degreeName, fieldOfStudy: field, endMonth: monthFromTerm(profile.graduation) }
}

const ALL_SKILL_NAMES = [...RESUME_SKILL_KEYWORDS, ...SKILL_KEYWORDS].map((s) => s.name)

type OpenForm = { section: SectionKey; item?: SectionItem<SectionKey>; initial?: Record<string, unknown> }

export function MyProfile() {
  const store = useStore()
  const { state, now, degreeProgram, dispatch } = store
  const { status, error, data } = state.profileSections
  const inventory = getSkillInventory(state, catalogOf(degreeProgram.data))
  const have = inventory.map((e) => e.name)
  const suggestions = [...new Set([...have, ...ALL_SKILL_NAMES])].sort((a, b) => a.localeCompare(b))

  const [editing, setEditing] = useState<SectionKey | 'skills' | null>(null)
  const [form, setForm] = useState<OpenForm | null>(null)
  const [importing, setImporting] = useState(false)
  const [addingSkill, setAddingSkill] = useState(false)
  const [notice, setNotice] = useState('')

  const associations = [
    ...data.experience.map((e) => ({ value: `experience:${e.id}`, label: itemName('experience', e) })),
    ...data.education.map((e) => ({ value: `education:${e.id}`, label: e.school })),
  ]

  function openAdd(section: SectionKey) {
    const initial = section === 'education' && data.education.length === 0 ? educationStart(state.profile, degreeProgram.data) : undefined
    setForm({ section, initial })
  }
  const openEdit = (section: SectionKey, item: SectionItem<SectionKey>) => setForm({ section, item })
  const toggleEdit = (key: SectionKey | 'skills') => setEditing((e) => (e === key ? null : key))

  async function removeSkill(entry: SkillEntry) {
    if (!window.confirm(`Remove ${entry.name} from your skills?`)) return
    try {
      if (entry.localName) dispatch({ type: 'skills/removeHave', skill: entry.localName })
      for (const id of entry.profileSkillIds) await store.deleteProfileSkill(id)
      setNotice(`Removed ${entry.name}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  const fullName = [state.profile.firstName, state.profile.lastName].filter(Boolean).join(' ')
  const header = (
    <section className="dash-card pf-header" aria-label="Profile summary">
      <span className="pf-avatar" aria-hidden="true">{profileInitials(state.profile) || '?'}</span>
      <div className="pf-header-text">
        <h1>{fullName || 'My Profile'}</h1>
        {profileSummary(state.profile) && <p>{profileSummary(state.profile)}</p>}
        <a className="text-link" href="#/onboarding">Edit my answers</a>
      </div>
      <div className="pf-header-actions">
        <button type="button" className="np-button primary" onClick={() => setImporting(true)} disabled={status !== 'ready'}>
          Import skills from resume
        </button>
        <p className="card-note">Your file stays on this device.</p>
      </div>
    </section>
  )

  if (status !== 'ready') {
    return (
      <div className="np-page pf-page">
        {header}
        {status === 'loading' ? (
          <section className="dash-card"><p className="card-note" role="status">Loading your profile…</p></section>
        ) : (
          <section className="dash-card" role="alert">
            <p className="pf-form-error">{error}</p>
            <button type="button" className="np-button secondary" onClick={store.reloadProfile}>Try again</button>
          </section>
        )}
      </div>
    )
  }

  const section = (key: SectionKey, list: ReactNode, count: number) => {
    const config = SECTIONS[key]
    return (
      <SectionCard
        key={key}
        id={`pf-${key}`}
        title={config.title}
        count={count}
        singular={config.singular}
        editing={editing === key}
        onAdd={() => openAdd(key)}
        onToggleEdit={() => toggleEdit(key)}
      >
        {count === 0 ? (
          <div className="card-empty">
            <button type="button" className="np-button secondary" onClick={() => openAdd(key)}>
              {key === 'education' ? 'Add your education' : `Add your first ${config.singular}`}
            </button>
          </div>
        ) : (
          list
        )}
      </SectionCard>
    )
  }

  const listProps = (key: SectionKey) => ({ editing: editing === key, onEdit: openEdit, now })

  return (
    <div className="np-page pf-page">
      {header}
      {notice && <p className="pf-notice" role="status">{notice}</p>}

      {section('experience', <ExperienceList items={data.experience} {...listProps('experience')} />, data.experience.length)}
      {section('education', <EducationList items={data.education} {...listProps('education')} />, data.education.length)}
      {section('certifications', <CertificationList items={data.certifications} {...listProps('certifications')} />, data.certifications.length)}
      {section('projects', <ProjectList items={data.projects} data={data} {...listProps('projects')} />, data.projects.length)}

      <SectionCard
        id="pf-skills"
        title="Skills"
        count={inventory.length}
        singular="skill"
        editing={editing === 'skills'}
        onAdd={() => setAddingSkill(true)}
        onToggleEdit={() => toggleEdit('skills')}
      >
        {inventory.length === 0 ? (
          <div className="card-empty">
            <button type="button" className="np-button secondary" onClick={() => setAddingSkill(true)}>Add your first skill</button>
          </div>
        ) : (
          <>
            <SkillGroups entries={inventory} onRemove={editing === 'skills' ? removeSkill : undefined} />
            {editing === 'skills' && (
              <p className="card-note">
                Skills from your experience, projects, and certifications come from those entries: edit the entry to change them.
                Course skills come from your passed courses on <a className="text-link" href="#/degree">My Degree</a>.
              </p>
            )}
          </>
        )}
      </SectionCard>

      {section('organizations', <OrganizationList items={data.organizations} data={data} {...listProps('organizations')} />, data.organizations.length)}

      {form && (
        <ItemForm
          section={form.section}
          item={form.item}
          initial={form.initial as never}
          onClose={() => setForm(null)}
          suggestions={suggestions}
          associations={associations}
        />
      )}
      {addingSkill && (
        <AddSkill
          have={have}
          suggestions={suggestions}
          onClose={() => setAddingSkill(false)}
          onAdd={async (name) => {
            await store.addProfileSkills([name], 'manual')
            setNotice(`Added ${name}.`)
          }}
        />
      )}
      {importing && (
        <ResumeImport
          have={have}
          onClose={() => setImporting(false)}
          onAdd={async (names) => {
            const added = await store.addProfileSkills(names, 'resume')
            setNotice(`Added ${added.length} ${added.length === 1 ? 'skill' : 'skills'} from your resume.`)
            return added.length
          }}
        />
      )}
    </div>
  )
}

function AddSkill({ have, suggestions, onClose, onAdd }: {
  have: string[]
  suggestions: string[]
  onClose: () => void
  onAdd: (name: string) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim().replace(/\s+/g, ' ')
    const owned = have.find((h) => sameSkill(h, clean))
    const problem = validateSkillName(clean) || (owned ? `You already have ${owned}.` : '')
    if (problem) return setError(problem)
    setBusy(true)
    try {
      await onAdd(clean)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Add skill" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="np-modal-body">
          <div className={`pf-field${error ? ' has-error' : ''}`}>
            <label htmlFor="pf-new-skill">Skill<span aria-hidden="true"> *</span></label>
            <input
              id="pf-new-skill"
              value={name}
              list="pf-skill-suggestions"
              placeholder="e.g. Tableau"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'pf-new-skill-error' : undefined}
              onChange={(e) => { setName(e.target.value); setError('') }}
            />
            <datalist id="pf-skill-suggestions">
              {suggestions.filter((s) => !have.some((h) => sameSkill(h, s))).map((s) => <option key={s} value={s} />)}
            </datalist>
            {error && <p className="pf-error" id="pf-new-skill-error">{error}</p>}
          </div>
        </div>
        <div className="np-modal-foot">
          <span className="pf-spacer" />
          <button type="button" className="np-button secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="np-button primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  )
}
