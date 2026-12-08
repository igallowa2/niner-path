import { useState } from 'react'
import { INTEREST_GROUPS, type CatalogClub } from '../../../shared/clubs'
import { useClubCatalog } from '../../lib/clubs'
import { useStore } from '../../store/hooks'
import { catalogClubId } from '../../store/reducer'
import type { Club } from '../../store/types'
import { CardTitle } from '../dashboard/parts'
import '../dashboard/dashboard.css'

const MATCHES_PAGE = 9
const BROWSE_PAGE = 24
const OTHER = 'Other'

function initials(name: string) {
  return name.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
}

function ClubLogo({ name, logoUrl }: { name: string; logoUrl?: string }) {
  return logoUrl
    ? <img className="club-logo" src={logoUrl} alt="" loading="lazy" />
    : <span className="club-logo club-logo-fallback" aria-hidden="true">{initials(name)}</span>
}

function EngageLink({ url, name }: { url: string; name: string }) {
  return (
    <a className="text-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${name} on NinerEngage (opens in a new tab)`}>
      NinerEngage ↗
    </a>
  )
}

/** One club from NinerEngage, with Join / Joined. */
function CatalogClubRow({ club, joined, onToggle }: { club: CatalogClub; joined: boolean; onToggle: () => void }) {
  return (
    <li className="club-row">
      <ClubLogo name={club.name} logoUrl={club.logoUrl} />
      <div>
        <strong>{club.name}</strong>
        {club.summary && <small>{club.summary}</small>}
        {club.interests.length > 0 && (
          <ul className="club-tags" aria-label="Interests">{club.interests.map((i) => <li key={i}>{i}</li>)}</ul>
        )}
      </div>
      <div className="club-actions">
        <button
          type="button"
          className={`np-button ${joined ? 'secondary' : 'primary'}`}
          aria-pressed={joined}
          aria-label={joined ? `Leave ${club.name}` : `Join ${club.name}`}
          onClick={onToggle}
        >
          {joined ? 'Joined ✓' : 'Join'}
        </button>
        <EngageLink url={club.engageUrl} name={club.name} />
      </div>
    </li>
  )
}

/** Clubs from NinerEngage, picked interests, and the clubs the student has joined. */
export function GetInvolved() {
  const { state, dispatch } = useStore()
  const { catalog, retry } = useClubCatalog()
  const [matchLimit, setMatchLimit] = useState(MATCHES_PAGE)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [browseLimit, setBrowseLimit] = useState(BROWSE_PAGE)

  const interests = state.clubInterests
  const joinedClubs = state.involvement.filter((c) => c.joined)
  const joinedIds = new Set(joinedClubs.map((c) => c.id))
  const isJoined = (club: CatalogClub) => joinedIds.has(catalogClubId(club.id))
  const toggleCatalog = (club: CatalogClub) =>
    dispatch(isJoined(club) ? { type: 'clubs/leave', id: catalogClubId(club.id) } : { type: 'clubs/join', club })
  const leave = (club: Club) =>
    dispatch(club.engageUrl ? { type: 'clubs/leave', id: club.id } : { type: 'involvement/toggleJoined', id: club.id })
  // Sample clubs picked for the student's career goal (from the store's sample data).
  const suggested = state.involvement.filter((c) => !c.joined && !c.engageUrl)

  const clubs = catalog.status === 'ready' ? catalog.data.clubs : []

  // Clubs that match the picked interests, best matches (most shared interests) first.
  const matches = clubs
    .map((club) => ({ club, score: club.interests.filter((i) => interests.includes(i)).length }))
    .filter(({ club, score }) => score > 0 && !isJoined(club))
    .sort((a, b) => b.score - a.score || a.club.name.localeCompare(b.club.name))
    .map(({ club }) => club)

  const search = query.trim().toLowerCase()
  const browsed = clubs.filter((club) => {
    if (group === OTHER ? club.interests.length > 0 : group && !club.interests.includes(group)) return false
    return !search || club.name.toLowerCase().includes(search) || club.summary.toLowerCase().includes(search)
  })

  const loadingOrError =
    catalog.status === 'loading' ? (
      <p className="card-note" role="status">Loading UNC Charlotte clubs…</p>
    ) : catalog.status === 'error' ? (
      <div className="card-empty" role="alert">
        <p>{catalog.message}</p>
        <button type="button" className="np-button secondary" onClick={retry}>Try again</button>
      </div>
    ) : null

  return (
    <div className="np-page">
      <header className="intro">
        <div>
          <h1>Get involved</h1>
          <p>
            Student organizations at UNC Charlotte. You've joined {joinedClubs.length}{' '}
            {joinedClubs.length === 1 ? 'club' : 'clubs'}.
          </p>
        </div>
      </header>

      <section className="dash-card" aria-labelledby="interests-title">
        <CardTitle id="interests-title" title="Clubs that interest you" subtitle="Pick what you're into and we'll show clubs that match." />
        <div className="interest-chips" role="group" aria-label="Your interests">
          {INTEREST_GROUPS.map((interest) => (
            <button
              key={interest}
              type="button"
              className={`interest-chip${interests.includes(interest) ? ' active' : ''}`}
              aria-pressed={interests.includes(interest)}
              onClick={() => { dispatch({ type: 'clubs/toggleInterest', interest }); setMatchLimit(MATCHES_PAGE) }}
            >
              {interests.includes(interest) ? '✓ ' : ''}{interest}
            </button>
          ))}
        </div>

        {interests.length === 0 ? (
          <p className="card-note">Choose one or more interests above to see matching clubs.</p>
        ) : loadingOrError ?? (
          matches.length === 0 ? (
            <p className="card-note">No clubs you haven't joined match these interests yet. Try another one, or browse all clubs below.</p>
          ) : (
            <>
              <p className="card-note" aria-live="polite">{matches.length} {matches.length === 1 ? 'club matches' : 'clubs match'} your interests</p>
              <ul className="club-list">
                {matches.slice(0, matchLimit).map((club) => (
                  <CatalogClubRow key={club.id} club={club} joined={false} onToggle={() => toggleCatalog(club)} />
                ))}
              </ul>
              {matches.length > matchLimit && (
                <button type="button" className="np-button secondary" onClick={() => setMatchLimit((n) => n + MATCHES_PAGE)}>
                  Show more matches
                </button>
              )}
            </>
          )
        )}
      </section>

      <div className="dashboard-lower">
        <section className="dash-card" aria-labelledby="your-clubs-title">
          <CardTitle id="your-clubs-title" title="Your clubs" subtitle={`${joinedClubs.length} joined`} />
          {joinedClubs.length === 0 ? (
            <p className="card-note">You haven't joined any clubs yet. Pick some interests above to find a few.</p>
          ) : (
            <ul className="club-list">
              {joinedClubs.map((club) => (
                <li className="club-row" key={club.id}>
                  <ClubLogo name={club.name} logoUrl={club.logoUrl} />
                  <div>
                    <strong>{club.name}</strong>
                    {club.description && <small>{club.description}</small>}
                  </div>
                  <div className="club-actions">
                    <button type="button" className="np-button secondary" onClick={() => leave(club)} aria-label={`Leave ${club.name}`}>Leave</button>
                    {club.engageUrl && <EngageLink url={club.engageUrl} name={club.name} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {suggested.length > 0 && (
          <section className="dash-card" aria-labelledby="suggested-title">
            <CardTitle
              id="suggested-title"
              title={state.profile.targetRole ? `Suggested for your ${state.profile.targetRole} goal` : 'Suggested clubs'}
              subtitle="Sample suggestions"
            />
            <ul className="np-list">
              {suggested.map((club) => (
                <li key={club.id}>
                  <div>
                    <strong>{club.name}</strong>
                    <small>{club.description}</small>
                    {club.relatedRoles.length > 0 && <small>Good for: {club.relatedRoles.join(', ')}</small>}
                  </div>
                  <button type="button" className="np-button primary" onClick={() => dispatch({ type: 'involvement/toggleJoined', id: club.id })} aria-label={`Join ${club.name}`}>
                    Join
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section className="dash-card" aria-labelledby="browse-title">
        <CardTitle
          id="browse-title"
          title="Browse all clubs"
          subtitle={catalog.status === 'ready' ? `${browsed.length} of ${clubs.length} clubs` : undefined}
        />
        <div className="inline-form club-filters">
          <input
            type="search"
            aria-label="Search clubs"
            placeholder="Search by name or topic"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setBrowseLimit(BROWSE_PAGE) }}
          />
          <select className="np-select" aria-label="Interest" value={group} onChange={(e) => { setGroup(e.target.value); setBrowseLimit(BROWSE_PAGE) }}>
            <option value="">All interests</option>
            {INTEREST_GROUPS.map((g) => <option key={g}>{g}</option>)}
            <option value={OTHER}>Other (no group)</option>
          </select>
        </div>
        {loadingOrError ?? (
          browsed.length === 0 ? (
            <p className="card-note">No clubs match that search.</p>
          ) : (
            <>
              <ul className="club-list">
                {browsed.slice(0, browseLimit).map((club) => (
                  <CatalogClubRow key={club.id} club={club} joined={isJoined(club)} onToggle={() => toggleCatalog(club)} />
                ))}
              </ul>
              {browsed.length > browseLimit && (
                <button type="button" className="np-button secondary" onClick={() => setBrowseLimit((n) => n + BROWSE_PAGE)}>
                  Show more clubs
                </button>
              )}
            </>
          )
        )}
      </section>

      <p className="disclaimer">
        Club details come from NinerEngage. Joining here saves the club in Niner Path only. To become a member,
        follow each club's NinerEngage page for meeting times and how to join.
      </p>
    </div>
  )
}
