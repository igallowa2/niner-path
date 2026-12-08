import { useState, type FormEvent } from 'react'
import { useStore } from '../../store/hooks'
import { CardTitle, EmptyState } from '../dashboard/parts'
import '../dashboard/dashboard.css'

/** A simple list of the skills the student has and wants. More to come. */
export function SkillBuilder() {
  const { state, dispatch } = useStore()
  const { has, target } = state.skills
  const [newSkill, setNewSkill] = useState('')

  function addTarget(e: FormEvent) {
    e.preventDefault()
    dispatch({ type: 'skills/addTarget', skill: newSkill })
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
        </section>

        <section className="dash-card" aria-labelledby="have-skills-title">
          <CardTitle id="have-skills-title" title="Skills you have" subtitle="From your profile and the skills you've marked" />
          {has.length === 0 ? (
            <EmptyState text="Add your skills to your profile so Niner Path can match you to jobs." action="Edit my profile" href="#/onboarding" />
          ) : (
            <ul className="chip-row">{has.map((s) => <li key={s}>{s}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  )
}
