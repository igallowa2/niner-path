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
- Browser localStorage, only for small personal settings: the courses you add on My Degree, the program you picked, and your Find Jobs filters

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
   This creates `prisma/dev.db` (not committed) with three sample applications and the course catalog. Full steps: [docs/database-setup.md](docs/database-setup.md).
3. For Find Jobs and Explore Careers, get free keys:
   - Adzuna: https://developer.adzuna.com/signup (gives an **App ID** and an **App Key**)
   - O*NET Web Services: https://services.onetcenter.org/developer/signup (gives an **API key**)
4. Open `.env` and replace the `your-...` placeholders. Save the file.

`.env` is in `.gitignore`: **never commit it**. Read our [API key rule](docs/api-keys.md) before you add any keys. Keys are only read by the server. They do not start with `VITE_`, so they are never sent to the browser. Without keys the app still runs; the search pages show "isn't set up yet."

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
- **Rate limit**: the server allows 30 searches per minute from one computer, so nobody can burn through our free API calls.
- **Attribution**: "Jobs by Adzuna" and the O*NET Web Services credit are shown as their terms require.

API routes (our server):

| Route | What it does |
|-------|--------------|
| `GET /api/applications` | All tracked applications (from the database) |
| `POST /api/applications` | Add an application |
| `PATCH /api/applications/:id/status` | Change an application's status |
| `DELETE /api/applications/:id` | Delete an application |
| `GET /api/colleges` | Colleges in the catalog |
| `GET /api/programs?college=&type=&search=` | Programs (all filters optional) |
| `GET /api/programs/:id` | One program with its requirement blocks |
| `GET /api/courses?prefix=` | All courses, or one subject's |
| `GET /api/courses/:code` | One course |
| `GET /api/jobs?what=&where=&page=` | Adzuna job search, simplified |
| `GET /api/careers?keyword=` | O*NET career search, simplified |
| `GET /api/health` | Which services are configured |

**AI assistant: paused.** The Claude-based assistant is turned off to avoid API costs. Any future AI UI must check `features.aiAssistant` in `src/config/features.ts`, controlled by `VITE_ENABLE_AI_ASSISTANT` (default `false`).

## My Degree, Course Planner, and the course catalog

- **Course catalog.** Degree requirements from the official [UNC Charlotte Undergraduate Catalog](https://catalog.charlotte.edu) (2026-2027) are stored in the same SQLite database as the job tracker: colleges, programs, requirement blocks, and courses. Right now it includes the Computer Science concentrations, Data Science (B.S. and minor), Economics (both B.S. concentrations and the minor), and the four Finance concentrations. `npm run db:seed` loads it from `prisma/catalog.json`. How to add more programs: [docs/catalog-import.md](docs/catalog-import.md).
- **My Degree** (sidebar): pick your program, then add the courses you have completed or are taking now (with a grade). The page shows your credits completed, a progress bar, how many requirements are done, and each requirement block marked **Done**, **In progress**, or **Needed**. Minimum grades are checked. Rules the app can't check automatically yet are listed at the bottom. A **View in catalog** link opens the official program page.
- **Course Planner** (sidebar): lists the courses you still need whose prerequisites you have met, and which requirements each one counts toward. You can filter by term. Courses with prerequisites the app can't read are flagged **Check prerequisites** instead of hidden. The term offerings in `src/data/catalog/term-offerings.json` are hand-entered samples for now.
- Both pages remind students that this is an unofficial planning tool and to confirm with their advisor and DegreeWorks.
- Your courses and chosen program are saved in this browser (localStorage), not in the database yet.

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
- **Delete.** Each card has a **Delete** button. The app asks you to confirm first.
- **Follow-up reminder** (issue #9). If an application has been **Applied** for 14 days or more, a yellow note above its card says "Applied N days ago. Send a follow-up?" It goes away when the status changes.
- **Database persistence.** Applications are stored in the local SQLite database through the Express API and Prisma. Application data remains available after refreshing the page. The database can be populated with three sample applications using the Prisma seed script. If the server isn't running, the page says so and offers **Try again**.

Design reference: [Figma prototype](https://www.figma.com/make/mP7NjRr3GMpWn9unnK4zFH/Onboarding-User-Flow) (Job Tracker page).

## Test the feature

### Automated tests

```bash
npm test
```

There are currently 155 tests across 18 test files. All 155 tests passed in the latest test run. None of them call the real Adzuna or O*NET APIs or need keys (they use fake replies), and the browser tests use a pretend API, so they don't need the server running.

| Test file | Tests | What it checks |
|---|---:|---|
| `server/app.test.ts` | 13 | Adzuna/O*NET requests are built correctly, replies are simplified, keys never leak, caching and cache expiry, empty/too-long searches rejected, bad key / rate limit / network errors, health check |
| `server/applicationRepository.test.ts` | 9 | Saving, updating, and deleting applications in a real test database, rejecting bad data, and "not found" for unknown ids |
| `server/rateLimit.test.ts` | 3 | Search routes reply 429 after the limit and reset later; tracker and catalog routes are not limited |
| `scripts/catalog/parse.test.ts` | 6 | The catalog import script reads program pages, course lines, "select" rules, and course pages correctly |
| `src/components/DegreePages.test.tsx` | 8 | My Degree loads a program with the advisor note, adds courses and updates progress, switches programs, server-down error; Course Planner shows only courses whose prerequisites are met; Dashboard shows real credit progress |
| `src/components/FollowUpReminder.test.tsx` | 2 | The reminder shows after 14 days as Applied, and hides before 14 days or once the status changes |
| `src/components/JobSearch.test.tsx` | 19 | Find Jobs layout, keyword and "remote" search, collapsible filters (keyboard, OR/AND rules, remembered after reload, works without localStorage), quick links, live Adzuna results, friendly errors, clicking a career searches jobs |
| `src/components/JobTracker.test.tsx` | 14 | Loading and empty states, server-down error with Try again, form opens, errors block saving, valid save adds a card with status "Saved", save failure keeps the form open, Cancel doesn't save, status change and failed status change, delete with and without confirming, follow-up reminder, data comes back after a reload |
| `src/components/SaveToTracker.test.tsx` | 4 | Saving a Find Jobs listing adds it to the tracker as "Saved", no duplicates, already-saved jobs show as saved, server-down error |
| `src/lib/catalog/fromApi.test.ts` | 7 | Turning the catalog API's data into the program format the degree pages use |
| `src/lib/catalog/prereqParser.test.ts` | 16 | Reading prerequisite text into rules, and flagging unclear text for review instead of guessing |
| `src/lib/catalog/progress.test.ts` | 16 | Degree progress math: minimum grades, repeated courses, "choose N" and credit-hour rules, a course counting once (or twice when allowed), which courses you can take next and in which term |
| `src/lib/catalog/skills.test.ts` | 4 | Tagging courses with skills from keywords in their descriptions |
| `src/lib/date.test.ts` | 2 | Counting calendar days since an application date |
| `src/lib/findJobs.test.ts` | 12 | Filter rules, search matching, quick views and sorting, subtitle text, saved filter preferences fall back safely |
| `src/lib/jobs.test.ts` | 4 | Career title to job keyword, job type guess, salary format, listing to tracker application |
| `src/lib/storage.test.ts` | 10 | The app talks to `/api/applications` correctly (GET, POST, PATCH, DELETE) and shows clear messages for bad data, not found, and server down |
| `src/lib/validation.test.ts` | 6 | Required fields, link format, blank link allowed, only http/https links |

Other checks: `npm run typecheck` (TypeScript) and `npm run lint`.

### Manual test checklist

Start the app with `npm run dev` and open http://localhost:5173. Click **Job Tracker** in the sidebar.

| Acceptance criterion | How to test | Result |
|----------------------|-------------|--------|
| "+ Add application" opens a form | Click **+ Add application** at the top right. An "Add application" form should appear. | |
| Blank Company/Role shows errors, doesn't save | Open the form. Leave everything empty and click **Save application**. You should see "Company is required." and "Role title is required." The form stays open and the count does not change. | |
| Bad link shows an error | Open the form. Type `Truist` for Company, `Risk Analyst` for Role title, and `truist jobs` for Posting link. Click **Save application**. You should see "Enter a full link that starts with http:// or https://" and nothing is added. | |
| Valid entry is added right away and the form closes | Open the form. Type `Duke Energy` for Company and `Data Intern` for Role title. Click **Save application**. The form closes, a "Added Data Intern at Duke Energy." message appears, the new card is at the top, and the count goes up by 1. | |
| Default status is Saved | Look at the Duke Energy card you just added (you didn't change Status). Its badge should say **Saved**. | |
| Cancel doesn't save | Open the form, type `Lowe's` for Company, then click **Cancel**. The form closes and no Lowe's card appears. | |
| Status change updates the badge | On the Duke Energy card, change the dropdown from Saved to **Applied**. The badge should change to Applied right away. | |
| Follow-up reminder shows and hides | Find the sample **Capital One** card (status Applied since 2026-09-22). A yellow note above it should say "Applied N days ago. Send a follow-up?" Change its status to **Interviewing**: the note disappears. (If you don't have the sample, run `npm run db:seed`.) | |
| Delete asks first, then removes the card | Click **Delete** on the Duke Energy card. Click **Cancel** in the pop-up: the card stays. Click **Delete** again and click **OK**: the card disappears, a "Deleted ..." message appears, and the count goes down by 1. | |
| Data is still there after a refresh | Add any application, then press Cmd+R (Mac) or Ctrl+R (Windows) to refresh. The card is still there with the same status. | |
| Clear error when the server is off | In the terminal running `npm run dev`, press Ctrl+C to stop it. Run `npm run dev:web` to start only the React app, then refresh the Job Tracker. You should see "Couldn't load your applications" and a **Try again** button. Stop it with Ctrl+C and run `npm run dev` again to get back to normal. | |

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
      FollowUpReminder.tsx
      JobSearch.tsx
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
      date.ts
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
  shared/
    api.ts
  docs/
    ai-design-review.md
    api-keys.md
    catalog-import.md
    database-setup.md
    deployment-checklist.md
    security-analysis.md
    uml/
  ...
```

## More documentation

- [Database setup](docs/database-setup.md)
- [Course catalog import](docs/catalog-import.md)
- [Security analysis](docs/security-analysis.md)
- [AI design review](docs/ai-design-review.md)
- [API key rule](docs/api-keys.md)
- [Deployment security checklist](docs/deployment-checklist.md)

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
