import { useStore } from '../../store/hooks'
import { CardTitle, EmptyState } from '../dashboard/parts'
import '../dashboard/dashboard.css'

/** Student organizations. Joining one is saved in the store. */
export function GetInvolved() {
  const { state, dispatch } = useStore()
  const clubs = state.involvement
  const joined = clubs.filter((c) => c.joined).length

  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>Get involved</h1>
          <p>Clubs and organizations that connect to your goals. You've joined {joined}.</p>
        </div>
      </header>
      <section className="dash-card" aria-labelledby="clubs-title">
        <CardTitle id="clubs-title" title="Clubs" subtitle={`${clubs.length} ${clubs.length === 1 ? 'organization' : 'organizations'}`} />
        {clubs.length === 0 ? (
          <EmptyState text="No clubs listed yet. Check campus events for club meetings." action="View events" href="#/events" />
        ) : (
          <ul className="np-list">
            {clubs.map((club) => (
              <li key={club.id}>
                <div>
                  <strong>{club.name}</strong>
                  <small>{club.description}</small>
                  {club.relatedRoles.length > 0 && <small>Good for: {club.relatedRoles.join(', ')}</small>}
                </div>
                <button
                  type="button"
                  className={`np-button ${club.joined ? 'secondary' : 'primary'}`}
                  aria-pressed={club.joined}
                  onClick={() => dispatch({ type: 'involvement/toggleJoined', id: club.id })}
                >
                  {club.joined ? 'Joined ✓' : 'Join'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
