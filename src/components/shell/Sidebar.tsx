import askIcon from '../../assets/icons/ask.svg'
import coursePlannerIcon from '../../assets/icons/course-planner.svg'
import dashboardIcon from '../../assets/icons/dashboard.svg'
import eventsIcon from '../../assets/icons/events.svg'
import findJobsIcon from '../../assets/icons/find-jobs.svg'
import getInvolvedIcon from '../../assets/icons/get-involved.svg'
import jobTrackerIcon from '../../assets/icons/job-tracker.svg'
import myDegreeIcon from '../../assets/icons/my-degree.svg'
import myProfileIcon from '../../assets/icons/my-profile.svg'
import settingsIcon from '../../assets/icons/settings.svg'
import skillBuilderIcon from '../../assets/icons/skill-builder.svg'
import brandMark from '../../assets/brand-mark.svg'
import { getNeedsAttentionCount } from '../../store/selectors'
import { useStore } from '../../store/hooks'

interface NavLink {
  hash: string
  label: string
  icon: string
  /** Other pages that should highlight this link. */
  also?: string[]
}

const MAIN: { group?: string; items: NavLink[] }[] = [
  { items: [{ hash: '#/dashboard', label: 'Dashboard', icon: dashboardIcon }] },
  {
    group: 'Academics',
    items: [
      { hash: '#/degree', label: 'My Degree', icon: myDegreeIcon },
      { hash: '#/planner', label: 'Course Planner', icon: coursePlannerIcon },
    ],
  },
  {
    group: 'Career',
    items: [
      { hash: '#/jobs', label: 'Job Tracker', icon: jobTrackerIcon },
      { hash: '#/find-jobs', label: 'Find Jobs', icon: findJobsIcon, also: ['#/careers'] },
      { hash: '#/skills', label: 'Skill Builder', icon: skillBuilderIcon },
    ],
  },
  {
    group: 'Campus',
    items: [
      { hash: '#/involvement', label: 'Get Involved', icon: getInvolvedIcon },
      { hash: '#/events', label: 'Events', icon: eventsIcon },
    ],
  },
  { items: [{ hash: '#/ask', label: 'Ask Niner Path', icon: askIcon }] },
]

const ACCOUNT: NavLink[] = [
  { hash: '#/profile', label: 'My Profile', icon: myProfileIcon },
  { hash: '#/settings', label: 'Settings', icon: settingsIcon },
]

interface Props {
  /** The current page, e.g. "#/jobs" */
  route: string
  /** Mobile: whether the menu is open. */
  open: boolean
  onNavigate: () => void
}

export function Sidebar({ route, open, onNavigate }: Props) {
  const { state, now } = useStore()
  const attention = getNeedsAttentionCount(state, now)

  const link = ({ hash, label, icon, also }: NavLink) => {
    const active = route === hash || (also ?? []).includes(route)
    const badge = hash === '#/jobs' && attention > 0 ? attention : 0
    return (
      <a
        key={hash}
        className={`nav-item${active ? ' active' : ''}`}
        href={hash}
        aria-current={active ? 'page' : undefined}
        aria-describedby={badge ? 'job-tracker-badge' : undefined}
        onClick={onNavigate}
      >
        <img className="nav-icon" src={icon} alt="" />
        <span>{label}</span>
        {badge > 0 && (
          <>
            {/* The number is hidden from screen readers so the link's name stays "Job Tracker"; they hear the description instead. */}
            <b className="nav-badge" aria-hidden="true">{badge}</b>
            <span id="job-tracker-badge" hidden>{badge === 1 ? '1 application needs' : `${badge} applications need`} attention</span>
          </>
        )}
      </a>
    )
  }

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} id="app-sidebar">
      <div className="side-brand"><img src={brandMark} alt="" /><span>Niner Path</span></div>
      <nav className="main-nav" aria-label="Main">
        {MAIN.map(({ group, items }, i) =>
          group ? (
            <div className="nav-group" key={group}>
              <small>{group}</small>
              {items.map(link)}
            </div>
          ) : (
            <div className="nav-group" key={i}>{items.map(link)}</div>
          ),
        )}
      </nav>
      <nav className="account-nav" aria-label="Account">
        {ACCOUNT.map(link)}
        <small>© Niner Path</small>
      </nav>
    </aside>
  )
}
