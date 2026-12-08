import { useDegreeProgram, useStore } from '../../store/hooks'
import { getDegreeProgress, getRecommendedCourses } from '../../store/selectors'
import { CardTitle, EmptyState, ProgressBar } from './parts'

export function DegreeProgressCard() {
  const { state, now } = useStore()
  const { data, retry } = useDegreeProgram()
  const { profile } = state
  const progress = getDegreeProgress(state, data)
  const { term, courses } = getRecommendedCourses(state, now)

  return (
    <section className="dash-card" aria-labelledby="degree-title">
      <CardTitle
        id="degree-title"
        title="Degree progress"
        subtitle={<>Catalog year <span>{profile.catalogYear || 'Not set'}</span></>}
        action={<a className="text-link" href="#/degree">View degree →</a>}
      />

      {progress ? (
        <>
          <div className="degree-number">
            <strong>{progress.completedCredits}</strong>
            <span>of {progress.requiredCredits} credits completed</span>
            <b>{progress.percent}%</b>
          </div>
          <ProgressBar value={progress.completedCredits} max={progress.requiredCredits} label="Degree progress" />
        </>
      ) : data.status === 'error' ? (
        <div className="card-empty" role="alert">
          <p>{data.message}</p>
          <button type="button" className="np-button secondary" onClick={retry}>Try again</button>
        </div>
      ) : (
        <p className="card-note" role="status">Loading your degree progress…</p>
      )}

      <div className="graduation-row">
        <span>Expected graduation</span>
        <strong>{profile.graduation || 'Not set'}</strong>
      </div>

      <div>
        <h3 className="card-subheading">Recommended for {term}</h3>
        {courses.length > 0 ? (
          <ul className="recommended-classes">
            {courses.map((c, i) => (
              <li className="recommended-class" key={c.code}>
                <span aria-hidden="true">{i + 1}</span>
                <div>
                  <strong>{c.code}</strong>
                  <small>{c.title || 'Title not in our catalog data yet'}</small>
                </div>
                <b>{c.credits !== null ? `${c.credits} cr` : '— cr'}</b>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState text={`No courses planned for ${term} yet.`} action="Plan courses" href="#/planner" />
        )}
      </div>

      {courses.length > 0 && <a className="np-button secondary full" href="#/planner">Open Course Planner</a>}
    </section>
  )
}
