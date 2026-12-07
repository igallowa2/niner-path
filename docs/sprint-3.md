# Niner Path: Sprint 3 Documentation

Niner Path is a degree and career planning app for UNC Charlotte students. This document covers Sprint 3: what we built, the problems we hit, the decisions we made, our security analysis, and how we tracked the work.

- Repository: https://github.com/igallowa2/niner-path
- Project board: https://github.com/users/igallowa2/projects/1
- Board insights (burn-up chart): https://github.com/users/igallowa2/projects/1/insights

## 1. Implementation Progress

### Completed and merged into `main`

| Feature | What it does | Pull request |
|---|---|---|
| Find Jobs redesign | The Find Jobs page was redesigned to match our Figma design and still shows live Adzuna listings. | #24 |
| Save to Job Tracker | The save icon on a Find Jobs listing adds that job to the Job Tracker as "Saved", with its posting link. | #24 |
| Course catalog database | Degree requirements from the UNC Charlotte 2026-2027 catalog are stored in our SQLite database (Computer Science, Data Science, Economics, and Finance programs). See `docs/catalog-import.md`. | #25 |
| My Degree and Course Planner | Both pages now read their requirements from the catalog database instead of hard-coded data. | #25 |
| Security analysis and rate limiting | McCumber's Cube analysis (Section 4) and a rate limit on the Adzuna and O\*NET search routes. | #26 |

### In progress

| Work | Owner | Status |
|---|---|---|
| #4 Save applications between visits | Ulyana631 | In progress on the board |
| #5 Search and filter | [TEAM TO FILL IN] | In progress on the board |
| #8 Application detail panel | [TEAM TO FILL IN] | In progress on the board |
| #9 Follow-up reminder | [TEAM TO FILL IN] (code written by Alina) | Code is on `feature/9-follow-up-reminder`. It has been updated with the latest `main` and is waiting for tests to pass before its pull request. |
| #16 Ask Niner Path | igallowa2 | In progress on the board. The AI assistant is turned off with a feature flag (`VITE_ENABLE_AI_ASSISTANT=false`) to avoid API costs. |
| Dashboard redesign and My Profile page | igallowa2 | Built on `feature/my-profile`, not merged yet. The profile becomes the one shared source of student data for the other pages. |

### Evidence of working features

- Automated tests: `server/rateLimit.test.ts`, `server/app.test.ts`, `server/applicationRepository.test.ts`, and the component and library tests in `src/` (for example `JobTracker.test.tsx`, `JobSearch.test.tsx`, `DegreePages.test.tsx`).
- Screenshots of the test run: [TEAM TO FILL IN]
- Screenshots of the pages (Find Jobs, Job Tracker, My Degree, Course Planner): [TEAM TO FILL IN]

## 2. Technical Challenges

| Challenge | What happened | How we handled it |
|---|---|---|
| Catalog site blocks automated downloads | Importing course descriptions and prerequisites from catalog.charlotte.edu was stopped by the site's bot protection on Nov 16 and again on Nov 19. | We did not try to get around it. We loaded program requirements from `prisma/catalog.json` and left course descriptions and prerequisites empty for now. Options for later: ask the Registrar for catalog API access, or parse course pages a student saves from the browser. |
| Merge conflicts after the Job Tracker moved to the database | The follow-up reminder branch (#9) was written when the Job Tracker saved to localStorage. `main` now loads and saves through the API, so `JobTracker.tsx` and `JobTracker.test.tsx` conflicted. | We kept `main`'s API version, placed the reminder above each application card, and rewrote the reminder test to use the test's fake API instead of localStorage. |
| Test runner and Node version | Vitest 5 supports Node 22, 24, and newer, but not Node 23. On a computer with Node 23 the tests hang and then fail without running. | Team members run the tests on Node 24. [TEAM TO FILL IN: add the Node version requirement to the README if the team agrees.] |
| Protecting the Adzuna API key | Adzuna sends its key in the URL, so calling it from the browser would expose the key. | All Adzuna and O\*NET calls go through our Express server, and the keys never reach the browser. |

## 3. Engineering Decisions

| Decision | Why |
|---|---|
| Keep API keys on an Express server instead of calling Adzuna and O\*NET from React | Anything in the browser bundle is public. Keys are read from `.env` only by the server and do not start with `VITE_`. |
| SQLite with Prisma for applications and the catalog | Each team member gets a local database file with no server to install, and Prisma migrations keep everyone's schema the same. |
| Cache search results on the server (10 minutes for jobs, 24 hours for careers) | Repeated searches do not use up our free API quota. |
| In-memory rate limit of 30 searches per minute per client | Protects the API quota (security concern S2). In memory is enough for one development server. A deployed app with several servers would need a shared store. |
| Do not build login this sprint | Login needs account storage, password hashing or university sign-on, sessions, and changes to every query. While the app runs only on the student's own computer, the server listens on `127.0.0.1` instead. Login is in the backlog as a blocker for deployment (S1). |
| Keep the AI assistant behind a feature flag that is off by default | Avoids paying for API calls while the feature is unfinished. |

## 4. Security Analysis (McCumber's Cube)

The full analysis, with details on each concern, is in [`docs/security-analysis.md`](security-analysis.md). Summary:

| # | Component | Security concern | Type | McCumber's Cube dimensions | Evidence / impact | Mitigation | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| S1 | Job Tracker API (`/api/applications`) | No authentication or authorization | Observed weakness | Confidentiality, Integrity; Storage, Processing; Technology | `server/app.ts` has no login or ownership check, and `DELETE /api/applications/:id` deletes any record by id. If deployed as-is, any user could read or delete everyone's applications. | Now: the server listens only on `127.0.0.1`. Before deployment: user accounts and every query filtered by the logged-in user. | High (before deployment) | Partly mitigated. Full fix in backlog. |
| S2 | Find Jobs and Explore Careers (`/api/jobs`, `/api/careers`) | No rate limit on routes that spend our Adzuna and O\*NET quota | Observed weakness | Availability; Processing, Transmission; Technology | A script or a stuck browser tab could use up the free quota, and the search pages would stop working for everyone. | 30 searches per minute per client. Over the limit, the server replies `429` and does not call Adzuna or O\*NET. | High | Implemented this sprint (`server/rateLimit.ts`, with tests). |
| S3 | Server configuration (`.env`, API keys) | Leaked API keys | Potential risk | Confidentiality; Storage, Transmission; Technology, Policies and Practices, People | `.env` is in `.gitignore` and keys stay on the server. The remaining risk is human error, such as force-adding `.env` or pasting a key into chat or a screenshot. | Keep current controls, turn on GitHub secret scanning and push protection, and agree on a team rule for sharing keys. | Medium | Technical controls done. Secret scanning and team rule in backlog. |
| S4 | Adzuna listings in Find Jobs | Malicious content from a third party (HTML, script, `javascript:` links) | Observed risk, mitigated | Integrity; Processing, Transmission; Technology | `server/adzuna.ts` strips HTML and only allows `http(s)` links. React escapes all text. `server/app.test.ts` checks that a `javascript:` link is removed. | Keep these controls and route any new data source through the same cleanup. | Medium | Implemented. |
| S5 | SQLite database file | Job-search data stored unencrypted | Potential risk | Confidentiality; Storage; Technology, Policies and Practices | Low risk on the student's own computer. `*.db` files are in `.gitignore`. It would matter on a shared server or backup. | Before deployment: managed database with encryption at rest and a limited database user. | Low now, High at deployment | Partly mitigated. Deployment item in backlog. |
| S6 | Browser, API, and external APIs | Data sent over plain HTTP | Potential risk | Confidentiality, Integrity; Transmission; Technology | Local traffic stays on `localhost`. Adzuna and O\*NET calls already use HTTPS. | Serve the deployed app over HTTPS only. | Low now, High at deployment | Backlog (deployment). |

## 5. Sprint Management

### Burndown chart

GitHub Projects only offers a burn-up chart, so we use it as our burndown. The gap between the Open line (total scope) and the Completed line is the work that remains.

![Burn-up chart from the project's Insights, Nov 4 to Dec 7](sprint-3/burndown.png)

### Board status (checked Dec 7)

- 20 issues total: 7 closed, 13 open.
- Board columns: 9 Todo, 5 In progress, 6 Done.
- In progress: #4 Save applications between visits (Ulyana631), #5 Search and filter, #8 Application detail panel, #9 Follow-up reminder, and #16 Ask Niner Path (igallowa2).

### What the chart shows

- **Scope grew from 17 to 20 issues around Dec 5 and 6**, when we added security issues #27, #28, and #29 from the security analysis. This is the step up in the Open line at the right side of the chart.
- **Completed work has been flat since about Nov 16.** The Completed line has not moved for about three weeks, so the gap between the lines (remaining work) did not shrink during that time, and it grew when the security issues were added. Pull requests #24, #25, and #26 were merged during this stretch, but no additional issues were closed, and five issues are still in progress.
- Reason for the flat stretch: [TEAM TO FILL IN]

### Priorities

- High: close out the five in-progress issues, starting with the ones that already have code ready (#9).
- High: S1 user accounts and per-user data is a blocker before any deployment.
- Medium: S3 secret scanning and the team rule for sharing keys.
- [TEAM TO FILL IN: confirm priorities and owners for #27, #28, and #29 on the board.]

## 6. Sprint Reflection

### What went well

[TEAM TO FILL IN]

### What needs improvement

[TEAM TO FILL IN]

### What we learned

[TEAM TO FILL IN]

## 7. Next Steps

1. Merge the follow-up reminder (#9) once its tests pass.
2. Finish and close the other in-progress issues: #4, #5, #8, and #16.
3. Review and merge the Dashboard redesign and My Profile page.
4. Work on the security backlog: #27, #28, and #29.
5. Close issues as soon as their pull requests merge, so the chart matches our real progress.
6. Add course descriptions and prerequisites to the catalog once we have a permitted way to get them.
7. [TEAM TO FILL IN: anything else planned for the next sprint.]

## AI assistance

We used Claude (an AI assistant) to help resolve merge conflicts, review the security analysis, and draft this document. The team reviewed every section against our code, issues, and project board, and filled in the reflection ourselves.
