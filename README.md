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

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
```

## Set up `.env`, the database, and API keys

1. Copy the example file: `cp .env.example .env`
2. Create your local database and load sample data:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
3. For Find Jobs and Explore Careers, get free keys:
   - Adzuna: https://developer.adzuna.com/signup (gives an **App ID** and an **App Key**)
   - O*NET Web Services: https://services.onetcenter.org/developer/signup (gives an **API key**)
4. Open `.env` and replace the `your-...` placeholders. Save the file.

`.env` is in `.gitignore`: **never commit it**. Keys are only read by the server. They do not start with `VITE_`, so they are never sent to the browser. Without keys the app still runs; the search pages show "isn't set up yet."

## Run the app locally

```bash
npm run dev
```

This starts both the React app (http://localhost:5173) and the API server (http://localhost:3001). Open the React link. Vite forwards `/api/...` requests to the server.

- `npm run server` (or `npm run dev:server`) starts only the API server; `npm run dev:web` starts only the React app.
- Check the server: open http://localhost:3001/api/health (shows whether each service has a key, never the keys).

## Find Jobs and Explore Careers (Sprint 2)

- **Find Jobs** (sidebar): search real listings from Adzuna by keyword and location. **Save to tracker** adds a job to the Job Tracker as "Saved" with its posting link.
- **Explore Careers** (sidebar): enter a major, interest, or keyword to see matching careers from O*NET. Click a career to search jobs with that title.
- **Errors** show friendly messages: no results, bad key, free limit reached, service not responding, server not running.
- **Caching**: the server remembers job searches for 10 minutes and career searches for 24 hours, so repeat searches don't use up free API calls.
- **Attribution**: "Jobs by Adzuna" and the O*NET Web Services credit are shown as their terms require.

API routes (our server):

| Route | What it does |
|-------|--------------|
| `POST /api/auth/signup` | Create an account and log in |
| `POST /api/auth/login` | Log in (sets the login cookie) |
| `POST /api/auth/logout` | Log out (ends the session, clears the cookie) |
| `GET /api/auth/me` | Who is logged in |
| `GET /api/applications` | The logged-in user's applications (from the database) |
| `POST /api/applications` | Add an application |
| `PATCH /api/applications/:id/status` | Change an application's status |
| `DELETE /api/applications/:id` | Delete an application |
| `GET /api/jobs?what=&where=&page=` | Adzuna job search, simplified |
| `GET /api/careers?keyword=` | O*NET career search, simplified |
| `GET /api/health` | Which services are configured |

**AI assistant: paused.** The Claude-based assistant is turned off to avoid API costs. Any future AI UI must check `features.aiAssistant` in `src/config/features.ts`, controlled by `VITE_ENABLE_AI_ASSISTANT` (default `false`).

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

## User accounts (issue #27)

The Job Tracker now belongs to each student: you have to log in to see it, and you only ever see your own applications.

- **Log in or create an account** on the Job Tracker page. Passwords need at least 8 characters. **Log out** is at the bottom of the sidebar.
- **Demo account** (local only): after `npm run db:seed`, log in as `demo@niner-path.test` with password `niner-path-demo` to see the three sample applications. This password is public, so never run the seed on a real server.
- **How it stays safe:**
  - Passwords are hashed with bcrypt (`bcryptjs`), so the database never stores the real password.
  - Logging in sets an `httpOnly` cookie (page scripts can't read it, and other sites can't send it with their requests). The database stores only a hash of the cookie's token.
  - Nothing about the login is kept in localStorage.
  - Every `/api/applications` route needs a login and only reads or changes the logged-in user's own applications. Someone else's application gets the same `404` as one that doesn't exist.
  - Login and signup are limited to 10 tries per 15 minutes per computer.
- **After pulling this change,** run `npm install`, `npm run db:migrate`, and `npm run db:seed`. Applications created before accounts existed have no owner, so they stay hidden. The seed replaces them with the demo account's samples.
- **Not built yet:** password reset, email verification, and deleting an account. The header profile (`src/lib/profile.ts`) and My Degree courses aren't tied to the account yet.

Code: `server/auth.ts` (passwords and sessions), `server/app.ts` (routes), `src/components/LoginPage.tsx`, `src/lib/auth.ts`. Tests: `server/auth.test.ts` and `src/components/LoginPage.test.tsx`.

Design reference: [Figma prototype](https://www.figma.com/make/mP7NjRr3GMpWn9unnK4zFH/Onboarding-User-Flow) (Job Tracker page).

## Test the feature

### Automated tests

```bash
npm test
```

There are currently 150 tests across 16 test files. All 150 tests passed in the latest test run.

| Test file | Tests |
|---|---:|
| `server/app.test.ts` | 13 |
| `server/applicationRepository.test.ts` | 9 |
| `server/rateLimit.test.ts` | 3 |
| `scripts/catalog/parse.test.ts` | 6 |
| `src/components/DegreePages.test.tsx` | 8 |
| `src/components/JobSearch.test.tsx` | 19 |
| `src/components/JobTracker.test.tsx` | 13 |
| `src/components/SaveToTracker.test.tsx` | 4 |
| `src/lib/catalog/fromApi.test.ts` | 7 |
| `src/lib/catalog/prereqParser.test.ts` | 16 |
| `src/lib/catalog/progress.test.ts` | 16 |
| `src/lib/catalog/skills.test.ts` | 4 |
| `src/lib/findJobs.test.ts` | 12 |
| `src/lib/jobs.test.ts` | 4 |
| `src/lib/storage.test.ts` | 10 |
| `src/lib/validation.test.ts` | 6 |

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
    catalog.json
    schema.prisma
    seed.ts
    seedCatalog.ts
  scripts/
    catalog/
      parse.test.ts
  server/
    adzuna.ts
    app.ts
    applicationRepository.ts
    applicationRepository.test.ts
    cache.ts
    catalogRepository.ts
    db.ts
    errors.ts
    index.ts
    onet.ts
    rateLimit.ts
    rateLimit.test.ts
  src/
    components/
      degree/
      find-jobs/
      AddApplicationForm.tsx
      AppHeader.tsx
      ApplicationCard.tsx
      CareerExplorer.tsx
      CoursePlanner.tsx
      Dashboard.tsx
      DegreeProgressCard.tsx
      JobTracker.tsx
      MyDegree.tsx
    config/
      features.ts
    data/
      catalog/
      sampleJobs.ts
    lib/
      catalog/
      api.ts
      findJobs.ts
      jobs.ts
      profile.ts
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
