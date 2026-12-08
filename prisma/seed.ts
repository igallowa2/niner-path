// Fills the local development database with the sample applications and the course catalog.
// Run with: npm run db:seed  (this clears existing applications and catalog data in YOUR local database only)
import { PrismaClient } from '@prisma/client'
import { todayIso } from '../src/lib/date'
import { sampleApplications } from '../src/store/mockData'
import { seedCatalog } from './seedCatalog'

const prisma = new PrismaClient()

async function main() {
  await prisma.jobApplication.deleteMany()

  // Dates are counted from today, so the dashboard always has deadlines coming up.
  const apps = sampleApplications(todayIso())
  for (const app of apps) {
    await prisma.jobApplication.create({
      data: {
        company: app.company,
        role: app.role,
        location: app.location,
        jobType: app.jobType,
        industry: app.industry,
        deadline: app.deadline,
        interviewAt: app.interviewAt ?? '',
        offerReplyBy: app.offerReplyBy ?? '',
        status: app.status,
        postingUrl: app.postingUrl,
        timeline: { create: app.timeline.map((t) => ({ status: t.status, date: t.date })) },
      },
    })
  }

  console.log(`Seeded ${apps.length} sample applications.`)

  await seedCatalog(prisma)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
