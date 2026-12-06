# Niner Path: Sprint 3 Security Analysis (McCumber's Cube)

This analysis looks at the code that is in `main` right now: the Express API in `server/`, the SQLite database (Prisma), the React app, and the Adzuna / O*NET integrations. We used McCumber's Cube to look at each concern from three sides:

- **Goal:** Confidentiality, Integrity, Availability
- **Information state:** Storage, Transmission, Processing
- **Safeguard:** Technology, Policies & Practices, Education & Awareness (People)

For each concern we say whether it is an **observed weakness** (we can point to it in our code) or a **potential risk** (it would matter in a different setup, such as after deployment).

## Summary table

| # | Component | Security concern | Type | McCumber's Cube dimensions | Evidence / impact | Mitigation | Priority | Status |
|---|-----------|------------------|------|----------------------------|-------------------|------------|----------|--------|
| S1 | Job Tracker API (`/api/applications`) | No authentication or authorization: anyone who can reach the API can read, change or delete every application | Observed weakness | Confidentiality, Integrity; Storage, Processing; Technology | `server/app.ts` has no login or ownership check. `DELETE /api/applications/:id` deletes any record by id. If the server were deployed as-is, every student would see and could delete everyone else's job search. | **Now:** the server only listens on `127.0.0.1`, so only the same computer can reach it. **Before deployment:** user accounts, a `userId` column on `JobApplication`, and every query filtered by the logged-in user. | High (before any deployment) | Partly mitigated (localhost only). Full fix added to backlog |
| S2 | Find Jobs / Explore Careers (`/api/jobs`, `/api/careers`) | No rate limit on routes that spend our Adzuna and O*NET quota | Observed weakness | Availability; Processing, Transmission; Technology | Each uncached search uses one call from our free API quota. A script, or a browser tab stuck in a loop, could use the whole quota, and Find Jobs and Explore Careers would stop working for everyone. The 10-minute / 24-hour cache helps only for repeated identical searches. | Per-client rate limit: 30 searches per minute across both routes. Over the limit, the server replies `429` with `Retry-After` and does **not** call Adzuna or O*NET. | High | **Implemented** this sprint (`server/rateLimit.ts`, tests in `server/rateLimit.test.ts`) |
| S3 | Server configuration (`.env`, Adzuna / O*NET keys) | Leaked API keys | Potential risk (the safeguards are in place) | Confidentiality; Storage, Transmission; Technology, Policies & Practices, People | Adzuna sends its key in the URL query string, so a leaked key or logged URL gives anyone our quota. Already in place: `.env` is in `.gitignore`; keys have no `VITE_` prefix, so Vite never puts them in the browser bundle; all Adzuna / O*NET calls happen on the server; the error handler never logs request URLs; tests use fake keys. What remains is human error, for example `git add -f .env` or pasting a key into a chat or screenshot. | Keep the current controls. Turn on GitHub secret scanning and push protection for the repo. Team rule: keys are shared only privately, never in issues, PRs, chat or screenshots, and are rotated if exposed. | Medium | Technical controls implemented. Secret scanning and the team rule added to backlog |
| S4 | Adzuna job listings shown in Find Jobs | Malicious content from a third party (HTML or script injection, `javascript:` links) | Observed risk, already mitigated | Integrity; Processing, Transmission; Technology | We display text and links we do not control. A listing could contain HTML in the description or a `javascript:` link, which could run code in the student's browser. `server/adzuna.ts` strips HTML from titles and descriptions, and `safeUrl()` only allows `http(s)` links. React escapes all text, and we never use `dangerouslySetInnerHTML`. `server/app.test.ts` checks that a `javascript:alert(1)` link is removed. | Keep these controls. Any new external data source must go through the same server-side cleanup. | Medium | Implemented (Sprint 2 / 3) |
| S5 | SQLite database file (`prisma/dev.db`) | Personal job-search data stored unencrypted | Potential risk | Confidentiality; Storage; Technology, Policies & Practices | The database holds companies, roles and status history for a student's job search. Locally the file is plain SQLite on the student's own computer, so the risk is low. It would matter on a shared server or a backup. `*.db` files are in `.gitignore`, so no one's data is pushed to GitHub. | **Now:** keep `*.db` ignored. **Before deployment:** a managed database with encryption at rest, a database user limited to this app's tables, and credentials kept in environment variables. | Low now / High at deployment | Partly mitigated (`.gitignore`). Deployment item added to backlog |
| S6 | Browser ↔ API ↔ external APIs | Data in transit over plain HTTP | Potential risk | Confidentiality, Integrity; Transmission; Technology | Locally, the browser talks to Vite and the API over `http://localhost`, which never leaves the computer. Calls to Adzuna and O*NET already use HTTPS. If deployed, plain HTTP would expose students' data on the network. | Serve over HTTPS only after deployment (hosting provider's TLS) and keep all external calls on HTTPS. | Low now / High at deployment | Backlog (deployment) |

## Notes on the key concerns

### S1: No authentication (the most important finding)

Right now Niner Path is a single-user app that runs on the student's own computer. That is why binding the server to `127.0.0.1` (in `server/index.ts`) is enough for this sprint: another device on the same Wi-Fi cannot reach the API.

The moment the app runs on a shared server, this breaks: one database, no idea who is asking, and a `DELETE` route that accepts any id. Server-side validation (`server/applicationRepository.ts`) stops bad data from being saved, but it does not stop the wrong person from changing good data. That is an authorization problem, not a validation problem.

We decided not to build login this sprint. It needs account storage, password hashing or university SSO, sessions, and changes to every query, and it is not needed while the app runs locally. It is in the backlog as a blocker for deployment.

### S2: Rate limiting (implemented this sprint)

How it works (`server/rateLimit.ts`):

- Each client (by IP address) gets 30 requests per 60-second window, shared between `/api/jobs` and `/api/careers`.
- Request 31 gets `429 Too Many Requests`, a `Retry-After` header, and a friendly message. The server returns before calling Adzuna or O*NET, so the quota is not touched.
- The Job Tracker and catalog routes are not limited, because they only use our own database.
- It is in memory, so it resets when the server restarts. That is fine for one development server. A deployed app with several servers would need a shared store such as Redis.

Tests (`server/rateLimit.test.ts`):

1. Three requests pass, the fourth gets `429` with `Retry-After: 60`, and Adzuna is called only three times.
2. Both routes share one counter, and the limit resets after the window.
3. Routes outside the limiter (such as `/api/health`) are not blocked.

## Backlog items created from this analysis

| Issue | From | Priority |
|-------|------|----------|
| Add user accounts and per-user ownership of applications (blocker for deployment) | S1 | High |
| Rate limit Adzuna / O*NET search routes | S2 | High (done this sprint) |
| Turn on GitHub secret scanning and push protection; write down the team rule for sharing keys | S3 | Medium |
| Deployment checklist: managed database with encryption at rest, limited database user, HTTPS | S5, S6 | Low until deployment |

## How we used AI in this analysis

We used Claude to review the server code and suggest possible concerns. We checked each suggestion against our own code before including it: we kept concerns we could point to in a file (S1, S2, S4), marked the ones that only matter after deployment as potential risks (S3, S5, S6), and dropped suggestions that do not apply to how the app runs now. The rate limiter code was suggested by AI. We reviewed it, ran the tests, and can explain how it works and why we chose these limits.
