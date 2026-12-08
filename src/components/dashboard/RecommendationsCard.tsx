import { useStore } from '../../store/hooks'
import { catalogOf, getRecommendations } from '../../store/selectors'
import { CardTitle, EmptyState } from './parts'

export function RecommendationsCard() {
  const { state, now, degreeProgram } = useStore()
  const { skill, event, club } = getRecommendations(state, now, catalogOf(degreeProgram.data))
  const rows = [
    skill && { kind: 'Skill', title: skill.name, reason: skill.reason, href: '#/skills' },
    event && { kind: 'Event', title: event.event.title, reason: event.reason, href: '#/events' },
    club && { kind: 'Involvement', title: club.club.name, reason: club.reason, href: '#/involvement' },
  ].filter((r) => !!r)

  return (
    <section className="dash-card" aria-labelledby="recommendations-title">
      <CardTitle id="recommendations-title" title="Based on your path" subtitle="Picked from your career goal and the jobs you're tracking" />
      {rows.length === 0 ? (
        <EmptyState text="Set a career goal and save a few jobs to get suggestions here." action="Set a career goal" href="#/onboarding" />
      ) : (
        <ul className="row-list">
          {rows.map((r) => (
            <li key={r.kind}>
              <a className="recommendation-row" href={r.href}>
                <span>{r.kind}</span>
                <div>
                  <strong>{r.title}</strong>
                  <small>{r.reason}</small>
                </div>
                <b aria-hidden="true">→</b>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
