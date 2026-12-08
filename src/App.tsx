import { useEffect, useState } from 'react'
import { CareerExplorer } from './components/CareerExplorer'
import { Dashboard } from './components/Dashboard'
import { JobSearch } from './components/JobSearch'
import { JobTracker } from './components/JobTracker'
import { CoursePlanner } from './components/CoursePlanner'
import { MyDegree } from './components/MyDegree'
import { Onboarding } from './components/onboarding/Onboarding'
import { toJobKeyword } from './lib/jobs'
import { isOnboardingComplete } from './lib/onboarding'
import { AppShell } from './components/shell/AppShell'
import { EventsPage } from './components/pages/EventsPage'
import { GetInvolved } from './components/pages/GetInvolved'
import { SkillBuilder } from './components/pages/SkillBuilder'
import { AskNinerPath, Settings } from './components/pages/ComingSoon'
import { MyProfile } from './components/profile/ProfilePage'
import { StoreProvider } from './store/StoreProvider'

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

  // "#/jobs?app=123" -> page "#/jobs" with options app=123
  const [path, query = ''] = route.split('?')
  const params = new URLSearchParams(query)

  // Onboarding is full screen, without the sidebar. After it's finished, it only opens from "Edit my profile".
  if (!onboarded || path === '#/onboarding') {
    const toDashboard = () => { window.location.hash = '#/dashboard' }
    const finish = () => {
      setOnboarded(true)
      toDashboard()
    }
    return <Onboarding onFinish={finish} onExit={toDashboard} />
  }

  let page
  if (path === '#/degree') page = <MyDegree />
  else if (path === '#/planner') page = <CoursePlanner />
  else if (path === '#/jobs') page = <JobTracker key={query} focusId={params.get('app') ?? ''} startAdding={params.get('add') === '1'} />
  else if (path === '#/find-jobs') page = <JobSearch key={jobSearch.n} initialWhat={jobSearch.what} autoSearch={jobSearch.auto} />
  else if (path === '#/careers') page = <CareerExplorer onFindJobs={findJobsFor} />
  else if (path === '#/skills') page = <SkillBuilder />
  else if (path === '#/involvement') page = <GetInvolved />
  else if (path === '#/events') page = <EventsPage />
  else if (path === '#/ask') page = <AskNinerPath />
  else if (path === '#/profile') page = <MyProfile />
  else if (path === '#/settings') page = <Settings />
  else page = <Dashboard />

  // The store is created after onboarding, so it starts with the student's answers.
  return (
    <StoreProvider>
      <AppShell route={path === '#/' || !path ? '#/dashboard' : path}>{page}</AppShell>
    </StoreProvider>
  )
}
