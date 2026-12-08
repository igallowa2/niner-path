import { useState, type FormEvent } from 'react'
import { useStore } from '../../store/hooks'
import { catalogOf, getSkillInventory, getSkillsToBuild } from '../../store/selectors'
import { SkillGroups } from '../profile/SkillGroups'
import '../profile/profile.css'
import { CardTitle, EmptyState } from '../dashboard/parts'
import '../dashboard/dashboard.css'

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The skills the student has (from every source) and the ones they want to build. */
export function SkillBuilder() {
  const { state, dispatch, degreeProgram } = useStore()
  const catalog = catalogOf(degreeProgram.data)
  // Every skill the student has, from every source (the same list My Profile shows).
  const inventory = getSkillInventory(state, catalog)
  const target = getSkillsToBuild(state, catalog)
  const [newSkill, setNewSkill] = useState('')
  const [note, setNote] = useState('')

  function addTarget(e: FormEvent) {
    e.preventDefault()
    const skill = newSkill.trim()
    const owned = inventory.find((h) => same(h.name, skill))?.name
    if (owned) {
      setNote(`You already have ${owned}.`)
    } else {
      dispatch({ type: 'skills/addTarget', skill })
      setNote('')
    }
    setNewSkill('')
  }

  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>Skill Builder</h1>
          <p>{state.profile.targetRole ? `Skills for your ${state.profile.targetRole} goal.` : 'Track the skills you have and the ones you want next.'}</p>
        </div>
        <a className="text-link" href="#/careers">Explore careers →</a>
      </header>

      <div className="dashboard-lower">
        <section className="dash-card" aria-labelledby="target-skills-title">
          <CardTitle id="target-skills-title" title="Skills to build" subtitle={`${target.length} on your list`} />
          {target.length === 0 ? (
            <p className="card-note">Nothing on your list. Add a skill below.</p>
          ) : (
            <ul className="np-list">
              {target.map((skill) => (
                <li key={skill}>
                  <strong>{skill}</strong>
                  <button type="button" className="np-button secondary" onClick={() => dispatch({ type: 'skills/markLearned', skill })}>
                    I have this now
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form className="inline-form" onSubmit={addTarget}>
            <input aria-label="New skill to build" placeholder="e.g. SQL" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} />
            <button type="submit" className="np-button primary" disabled={!newSkill.trim()}>Add</button>
          </form>
          {note && <p className="card-note" role="status">{note}</p>}
        </section>

        <section className="dash-card" aria-labelledby="have-skills-title">
          <CardTitle id="have-skills-title" title="Skills you have" subtitle="Added by you, from your resume and profile, and from your passed courses" />
          {inventory.length === 0 ? (
            <EmptyState text="Add your skills on My Profile, or import them from your resume, so Niner Path can match you to jobs." action="Go to My Profile" href="#/profile" />
          ) : (
            <>
              <SkillGroups entries={inventory} />
              <p className="card-note">
                To add or remove skills, go to <a className="text-link" href="#/profile">My Profile</a>. Course skills come from
                the courses you've passed: remove the course or mark it in progress on <a className="text-link" href="#/degree">My Degree</a>.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
