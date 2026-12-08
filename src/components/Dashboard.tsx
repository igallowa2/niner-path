import { useCompletedCourses } from '../lib/catalog/completedCourses'
import { useDegreeProgram } from '../lib/catalog/data'
import { getDegreeProgress } from '../lib/catalog/progress'
import { getProfile } from '../lib/profile'
import { DegreeProgressCard } from './DegreeProgressCard'

export function Dashboard() {
  const { courses } = useCompletedCourses()
  const { data } = useDegreeProgram()
  // Catalog year and graduation come from the student's onboarding answers, not the catalog data.
  const { catalogYear, graduation } = getProfile()
  // Real progress from the student's courses; the card keeps its own defaults until the catalog loads.
  const progress = data.status === 'ready' ? getDegreeProgress(courses, data.program, data.catalog) : undefined

  return (
    <section className="dashboard">
      <header className="tracker-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Keep track of your academic and career goals.</p>
        </div>
      </header>
      {progress ? (
        <DegreeProgressCard
          completedCredits={progress.completedCredits}
          totalCredits={progress.totalCredits}
          catalogYear={catalogYear}
          expectedGraduation={graduation}
        />
      ) : (
        <DegreeProgressCard catalogYear={catalogYear} expectedGraduation={graduation} />
      )}
    </section>
  )
}
