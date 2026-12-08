// Fills the local development database with a demo account, its three sample applications, and the course catalog.
// Run with: npm run db:seed  (this clears existing applications and catalog data in YOUR local database only)
// Never run this on a deployed server: the demo password below is public (docs/deployment-checklist.md).
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { sampleApplications } from '../src/lib/sampleData'
import { seedCatalog } from './seedCatalog'

const prisma = new PrismaClient()

/** Local development login. Public on purpose: it only exists in your own dev.db. */
const DEMO_EMAIL = 'demo@niner-path.test'
const DEMO_PASSWORD = 'niner-path-demo'

async function main() {
  await prisma.jobApplication.deleteMany()

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)
  const demo = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash },
    create: { email: DEMO_EMAIL, passwordHash },
  })

  for (const app of sampleApplications) {
    await prisma.jobApplication.create({
      data: {
        userId: demo.id,
        company: app.company,
        role: app.role,
        location: app.location,
        jobType: app.jobType,
        industry: app.industry,
        deadline: app.deadline,
        status: app.status,
        postingUrl: app.postingUrl,
        timeline: { create: app.timeline.map((t) => ({ status: t.status, date: t.date })) },
      },
    })
  }

  console.log(`Seeded ${sampleApplications.length} sample applications for ${DEMO_EMAIL} (password: ${DEMO_PASSWORD}).`)

  await seedCatalog(prisma)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
