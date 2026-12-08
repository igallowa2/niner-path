import { Fragment, useEffect, useState } from 'react'
import { CareerExplorer } from './components/CareerExplorer'
import { Dashboard } from './components/Dashboard'
import { JobSearch } from './components/JobSearch'
import { JobTracker } from './components/JobTracker'
import { CoursePlanner } from './components/CoursePlanner'
import { MyDegree } from './components/MyDegree'
import { Onboarding } from './components/onboarding/Onboarding'
import { toJobKeyword } from './lib/jobs'
import { isOnboardingComplete } from './lib/onboarding'

const NAV = [
  { group: 'Overview', items: [{ hash: '#/dashboard', label: 'Dashboard' }] },
  {
    group: 'Academics',
    items: [
      { hash: '#/degree', label: 'My Degree' },
      { hash: '#/planner', label: 'Course Planner' },
    ],
  },
  {
    group: 'Career',
    items: [
      { hash: '#/jobs', label: 'Job Tracker' },
      { hash: '#/find-jobs', label: 'Find Jobs' },
      { hash: '#/careers', label: 'Explore Careers' },
    ],
  },
]

export default function App() {
  const [route, setRoute] = useState(() => window.location.hash || '#/dashboard')
  // A career picked on Explore Careers. `n` changes on every pick so Find Jobs starts a fresh search.
  const [jobSearch, setJobSearch] = useState({ what: '', auto: false, n: 0 })
  // Onboarding is the way in: until it's finished, every page shows onboarding instead (issue #11).
  const [onboarded, setOnboarded] = useState(isOnboardingComplete)

  useEffect(() => {
    function handleHashChange() {
      setRoute(window.location.hash || '#/dashboard')
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  function findJobsFor(careerTitle: string) {
    setJobSearch((s) => ({ what: toJobKeyword(careerTitle), auto: true, n: s.n + 1 }))
    window.location.hash = '#/find-jobs'
  }

  // Not onboarded yet: show the address as #/onboarding too, without adding a Back-button step.
  useEffect(() => {
    if (!onboarded && route !== '#/onboarding') window.history.replaceState(null, '', '#/onboarding')
  }, [onboarded, route])

  // Onboarding is full screen, without the sidebar. After it's finished, it only opens from "Edit my profile".
  if (!onboarded || route === '#/onboarding') {
    const toDashboard = () => { window.location.hash = '#/dashboard' }
    const finish = () => {
      setOnboarded(true)
      toDashboard()
    }
    return <Onboarding onFinish={finish} onExit={toDashboard} />
  }

  let page
  if (route === '#/degree') page = <MyDegree />
  else if (route === '#/planner') page = <CoursePlanner />
  else if (route === '#/jobs') page = <JobTracker />
  else if (route === '#/find-jobs') page = <JobSearch key={jobSearch.n} initialWhat={jobSearch.what} autoSearch={jobSearch.auto} />
  else if (route === '#/careers') page = <CareerExplorer onFindJobs={findJobsFor} />
  else page = <Dashboard />

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">N</span> Niner Path</div>
        <nav aria-label="Main">
          {NAV.map(({ group, items }) => (
            <Fragment key={group}>
              <p className="nav-group">{group}</p>
              {items.map(({ hash, label }) => (
                <a
                  key={hash}
                  className={`nav-item${route === hash ? ' active' : ''}`}
                  href={hash}
                  aria-current={route === hash ? 'page' : undefined}
                >
                  {label}
                </a>
              ))}
            </Fragment>
          ))}
        </nav>
      </aside>
      <main className="content">
        {page}
      </main>
    </div>
  )
}
