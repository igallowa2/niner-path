/**
 * Sample data, all in one place. Everything here is illustrative, not real postings or events.
 *
 * - sampleApplications() fills the database when you run `npm run db:seed` (prisma/seed.ts).
 * - createSampleState() fills the store's local parts the first time the app opens,
 *   and only if nothing is saved yet. The dashboard shows a "Sample data" pill while it's in use.
 *
 * Dates are counted from today, so the dashboard always has something coming up.
 */
import { addDays, nextSemester } from '../lib/date'
import type { Application } from '../types'
import type { SavedState } from './types'

export function sampleApplications(today: string): Application[] {
  const day = (n: number) => addDays(today, n)
  return [
    {
      id: 'sample-boa',
      company: 'Bank of America',
      role: 'Financial Analyst Program',
      location: 'Charlotte, NC',
      jobType: 'Full-time',
      industry: 'Finance',
      deadline: day(2),
      status: 'Saved',
      postingUrl: '',
      timeline: [{ status: 'Saved', date: day(-6) }],
    },
    {
      id: 'sample-duke',
      company: 'Duke Energy',
      role: 'Business Analyst Intern',
      location: 'Charlotte, NC',
      jobType: 'Internship',
      industry: 'Energy',
      deadline: day(16),
      status: 'Saved',
      postingUrl: '',
      timeline: [{ status: 'Saved', date: day(-3) }],
    },
    {
      id: 'sample-capital-one',
      company: 'Capital One',
      role: 'Data Analytics Intern',
      location: 'Richmond, VA',
      jobType: 'Internship',
      industry: 'Data analytics',
      deadline: day(-4),
      status: 'Applied',
      postingUrl: '',
      timeline: [
        { status: 'Saved', date: day(-20) },
        { status: 'Applied', date: day(-12) },
      ],
    },
    {
      id: 'sample-wells-fargo',
      company: 'Wells Fargo',
      role: 'Analytics Summer Intern',
      location: 'Charlotte, NC',
      jobType: 'Internship',
      industry: 'Banking',
      deadline: day(-2),
      status: 'Applied',
      postingUrl: '',
      timeline: [
        { status: 'Saved', date: day(-15) },
        { status: 'Applied', date: day(-8) },
      ],
    },
    {
      id: 'sample-truist',
      company: 'Truist',
      role: 'Risk Analyst Program',
      location: 'Charlotte, NC',
      jobType: 'Full-time',
      industry: 'Risk',
      deadline: '',
      interviewAt: `${day(3)}T10:00`,
      status: 'Interviewing',
      postingUrl: '',
      timeline: [
        { status: 'Saved', date: day(-30) },
        { status: 'Applied', date: day(-25) },
        { status: 'Interviewing', date: day(-5) },
      ],
    },
    {
      id: 'sample-lowes',
      company: "Lowe's",
      role: 'Merchandising Analyst Intern',
      location: 'Mooresville, NC',
      jobType: 'Internship',
      industry: 'Retail',
      deadline: '',
      offerReplyBy: day(6),
      status: 'Offer',
      postingUrl: '',
      timeline: [
        { status: 'Saved', date: day(-40) },
        { status: 'Applied', date: day(-35) },
        { status: 'Interviewing', date: day(-20) },
        { status: 'Offer', date: day(-2) },
      ],
    },
  ]
}

/** Sample local data. `skills` is the student's own skills from onboarding. */
export function createSampleState(skills: string[], now = new Date()): SavedState {
  return {
    usingSampleData: true,
    clubInterests: [],
    degree: {
      // Real course codes from the Economics, Business Concentration program in our catalog data.
      completedCourses: [
        { code: 'ECON 2101', status: 'completed', grade: 'A' },
        { code: 'ECON 2102', status: 'completed', grade: 'A' },
        { code: 'MATH 1120', status: 'completed', grade: 'B' },
        { code: 'ECON 3123', status: 'completed', grade: 'B' },
        { code: 'ECON 3125', status: 'completed', grade: 'A' },
        { code: 'FINN 3120', status: 'completed', grade: 'B' },
        { code: 'MKTG 3110', status: 'completed', grade: 'A' },
        { code: 'MGMT 3140', status: 'completed', grade: 'A' },
        { code: 'BLAW 3150', status: 'completed', grade: 'B' },
        { code: 'INFO 3130', status: 'completed', grade: 'A' },
        { code: 'COMM 3160', status: 'completed', grade: 'A' },
        { code: 'OPER 3100', status: 'in-progress' },
      ],
    },
    coursePlan: [
      {
        term: nextSemester(now),
        courses: [
          { code: 'ECON 3112', title: 'Econometrics', credits: 3 },
          { code: 'ECON 3122', title: 'Intermediate Microeconomics', credits: 3 },
          // TODO(team): ECON 3141 isn't in prisma/catalog.json yet, so we don't have its official
          // title or credits. Fill these in from the catalog instead of guessing.
          { code: 'ECON 3141', title: '', credits: null },
        ],
      },
    ],
    // Events are real (NinerEngage + Campus Events), so there are no sample events.
    goingEventIds: [],
    skills: {
      has: [...skills],
      target: ['SQL', 'Python', 'Tableau', 'Financial modeling'].filter((s) => !skills.includes(s)),
    },
    involvement: [
      {
        id: 'club-econ',
        name: 'Economics Club',
        description: 'Talks, market roundtables, and networking with economics alumni.',
        relatedRoles: ['Economist', 'Financial Analyst', 'Research Assistant'],
        joined: false,
      },
      {
        id: 'club-data',
        name: 'Data Analytics Society',
        description: 'Hands-on data projects with SQL, Python, and dashboards.',
        relatedRoles: ['Data Analyst', 'Business Analyst', 'Data Scientist'],
        joined: false,
      },
      {
        id: 'club-finance',
        name: 'Finance and Investment Club',
        description: 'Stock pitches, investing practice, and finance career prep.',
        relatedRoles: ['Financial Analyst', 'Investment Banking Analyst', 'Risk Analyst'],
        joined: false,
      },
    ],
  }
}
