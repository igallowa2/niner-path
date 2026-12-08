import { longDate } from '../lib/date'
import { profileSummary } from '../lib/profile'
import { useStore } from '../store/hooks'
import { DeadlinesCard } from './dashboard/DeadlinesCard'
import { DegreeProgressCard } from './dashboard/DegreeProgressCard'
import { EventsRow } from './dashboard/EventsRow'
import { GettingStartedCard } from './dashboard/GettingStartedCard'
import { JobTrackerBoard } from './dashboard/JobTrackerBoard'
import { RecommendationsCard } from './dashboard/RecommendationsCard'
import './dashboard/dashboard.css'

/** Everything on the dashboard comes from the shared store (src/store). */
export function Dashboard() {
  const { state, now } = useStore()

  return (
    <div className="dashboard-page">
      <header className="intro">
        <div>
          <h1>Your next steps, all in one place.</h1>
          <p>{profileSummary(state.profile)}</p>
        </div>
        <div className="snapshot">
          <span>{longDate(now)}</span>
          {state.usingSampleData && <span className="sample-pill" title="Remove it in Settings">Sample data</span>}
        </div>
      </header>

      <div className="dashboard-hero-grid">
        <GettingStartedCard />
        <DegreeProgressCard />
      </div>

      <JobTrackerBoard />

      <div className="dashboard-lower">
        <DeadlinesCard />
        <RecommendationsCard />
      </div>

      <EventsRow />

      <p className="disclaimer">
        Dashboard information is illustrative sample data. Confirm academic requirements with your advisor and
        opportunity details with employers or campus services.
      </p>
    </div>
  )
}
