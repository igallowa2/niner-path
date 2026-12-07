# Niner Path

Niner Path is an academic and career planning app for UNC Charlotte students. It brings degree progress, course planning, job tracking, and campus involvement into one place.

This repository contains our ongoing ITSC 3155 team project. The application includes a Job Tracker for managing job applications, Find jobs for searching job listings, and Explore Careers for discovering career opportunities.

## Tech stack

- React 19 + TypeScript
- Vite (dev server and build)
- Express API server
- SQLite (local database)
- Prisma ORM (database management and migrations)
- Vitest + React Testing Library (tests)

## Install dependencies

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

## Run the app locally

```bash
npm run dev
```

Then open the link it prints (usually http://localhost:5173).

## The implemented feature: Job Tracker

Linked issues: #1 Add a job application, #2 View my applications as a list, #3 Update an application's status, #4 Save my applications between visits.

What it does:

- **Add an application.** Click **+ Add application**, fill in the form, and click **Save application**.
  - Company and Role title are required. Leaving them blank shows an error and nothing is saved.
  - The posting link must be a full web address (starting with `http://` or `https://`) if you enter one.
  - New applications start as **Saved** unless you pick another status.
  - **Cancel** closes the form without saving.
- **See your applications.** Each card shows company, role, location, job type, industry, deadline, and a colored status badge. If there are none, an empty message appears.
- **Change status.** Use the dropdown on any card (Saved, Applied, Interviewing, Offer, Rejected). The badge and the "last change" date update right away.
- **Database persistence.** Applications are stored in the local SQLite database through the Express API and Prisma. Application data remains available after refreshing the page. The database can be populated with three sample applications using the Prisma seed script.

Design reference: [Figma prototype](https://www.figma.com/make/mP7NjRr3GMpWn9unnK4zFH/Onboarding-User-Flow) (Job Tracker page).

## Test the feature

### Automated tests

```bash
npm test
```

There are currently 21 tests across 3 test files. All 21 tests passed in the latest test run.

| Test file | Tests | What it checks |
|---|---:|---|
| `server/applicationRepository.test.ts` | 7 | Database application repository operations |
| `src/lib/validation.test.ts` | 6 | Required fields, link format, and validation |
| `src/components/JobTracker.test.tsx` | 8 | Job Tracker interface, adding applications, and status changes |

### Manual test checklist

| Acceptance criterion | How to test | Result |
|----------------------|-------------|--------|
| "+ Add application" opens a form | Click the button | |
| Blank Company/Role shows errors, doesn't save | Click Save with the form empty | |
| Bad link shows an error | Type `truist jobs` in Posting link, then Save | |
| Valid entry is added right away and the form closes | Fill in Company + Role, then Save | |
| Default status is Saved | Save without changing Status | |
| Cancel doesn't save | Type something, then Cancel | |
| Status change updates the badge | Change a card's dropdown | |
| Data is still there after a refresh | Add one, then refresh the page | |

## Project structure

```
niner-path/
  prisma/
    migrations/
    dev.db
    schema.prisma
    seed.ts
  server/
    app.ts
    applicationRepository.ts
    applicationRepository.test.ts
    db.ts
    index.ts
  src/
    components/
      AddApplicationForm.tsx
      ApplicationCard.tsx
      Dashboard.tsx
      DegreeProgressCard.tsx
      JobTracker.tsx
      MyDegree.tsx
    lib/
      sampleData.ts
      storage.ts
      validation.ts
    App.tsx
    index.css
    main.tsx
    types.ts
  ...
```

## AI usage disclosure

We used AI tools during this sprint:
Claude
Co-pilot


- **GitHub Copilot (VS Code)** with the **Figma MCP Server** to read our Figma Job Tracker frame and suggest components, layout, and an implementation plan.
- **Claude** to help draft GitHub Issues from our user stories and to suggest starter code and tests for the Job Tracker.

## What our team did ourselves:

- Designed and developed the application features.
- Implemented the frontend components and backend API.
- Configured the SQLite database and Prisma migrations.
- Tested the application and verified functionality.
- Reviewed and modified AI-generated suggestions to fit our project requirements.


## Team

- Ivory Galloway
- Elaman Amangali
- Olivia Parker-George
- Alina Dyadchenko
- Ulyana Bakhurevich
