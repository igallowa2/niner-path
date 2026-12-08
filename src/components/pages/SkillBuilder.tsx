import { useState, type FormEvent } from 'react'
import { useStore } from '../../store/hooks'
import { allSkillsHave, catalogOf, getSkillsToBuild, skillsFromCourses } from '../../store/selectors'
import { CardTitle, EmptyState } from '../dashboard/parts'
import '../dashboard/dashboard.css'

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The skills the student has (added by hand or from completed courses) and the ones they want. */
export function SkillBuilder() {
  const { state, dispatch, degreeProgram } = useStore()
  const catalog = catalogOf(degreeProgram.data)
  const manual = state.skills.has
  // Course skills the student didn't also add by hand.
  const fromCourses = skillsFromCourses(state, catalog).filter((c) => !manual.some((m) => same(m, c.skill)))
  const target = getSkillsToBuild(state, catalog)
  const [newSkill, setNewSkill] = useState('')
  const [note, setNote] = useState('')

  function addTarget(e: FormEvent) {
    e.preventDefault()
    const skill = newSkill.trim()
    const owned = allSkillsHave(state, catalog).find((h) => same(h, skill))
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
          <CardTitle id="have-skills-title" title="Skills you have" subtitle="From your profile, the skills you've marked, and your completed courses" />
          {manual.length === 0 && fromCourses.length === 0 ? (
            <EmptyState text="Add your skills to your profile so Niner Path can match you to jobs." action="Edit my profile" href="#/onboarding" />
          ) : (
            <>
              {manual.length > 0 && <ul className="chip-row" aria-label="Skills you added">{manual.map((s) => <li key={s}>{s}</li>)}</ul>}
              {fromCourses.length > 0 && (
                <div className="course-skills">
                  <h3 className="course-skills-title">From your courses</h3>
                  <ul className="course-skill-list" aria-label="Skills from your courses">
                    {fromCourses.map(({ skill, courses }) => (
                      <li key={skill}>
                        <span className="course-skill-tag">{skill}</span>
                        <span className="course-skill-from">From {courses.join(', ')}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="card-note">
                    These come from the courses you've passed. To remove one, remove the course or mark it in progress
                    on <a href="#/degree">My Degree</a>.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
