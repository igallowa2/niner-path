# Niner Path - Deployment Security Checklist

Right now Niner Path only runs on each student's own computer: the API server listens on `127.0.0.1`, so nothing outside that computer can reach it. Before we put it on a real server for other people to use, every box below must be checked.

Each item says whether our code **already handles it** (and where), is **partly done**, or is **still to do**. It builds on the [security analysis](security-analysis.md) (S1 to S6) and the [API key rule](api-keys.md).

> **Blocker:** do not deploy until user accounts and per-user applications (issue #27, security analysis S1) are done. Without them, anyone who can reach the server can read, change, and delete every student's applications.

## 1. Environment variables and keys

- [x] **Keys are read only on the server.** Already handled: `server/index.ts` loads `.env` and passes the keys to `createApp`. The browser never calls Adzuna or O*NET directly (`server/adzuna.ts`, `server/onet.ts`).
- [x] **No server key uses the `VITE_` prefix.** Already handled: see `.env.example`. Only `VITE_ENABLE_AI_ASSISTANT` (not a secret) uses it.
- [x] **`.env` is never committed.** Already handled: `.gitignore` ignores `.env` and `.env.*` (but keeps `.env.example`). We checked the full git history for issue #28 and found no real keys.
- [x] **`/api/health` and error replies never show keys.** Already handled: `server/app.ts` (`/api/health` only returns true/false), tested in `server/app.test.ts`.
- [ ] **Set the keys in the hosting provider's secret settings**, not in a `.env` file copied onto the server, and use separate keys for production (not anyone's personal development keys). Still to do.
- [ ] **GitHub secret scanning and push protection are on.** Still to do (repo Settings > Code security). See [api-keys.md](api-keys.md).

## 2. HTTPS

- [x] **Calls to Adzuna and O*NET use HTTPS.** Already handled: `server/adzuna.ts` and `server/onet.ts` call `https://` addresses.
- [ ] **The site itself is served only over HTTPS**, and plain `http://` redirects to `https://`. Still to do: turn on the hosting provider's TLS certificate (security analysis S6).
- [ ] **Add security headers** (for example `Strict-Transport-Security`, `X-Content-Type-Options`, `Content-Security-Policy`), for instance with the `helmet` package. Still to do. `server/app.ts` only turns off the `X-Powered-By` header so far.

## 3. CORS (which other websites may call our API)

- [x] **Other websites can't read our API's replies.** Already handled by default: `server/app.ts` adds no CORS headers, so browsers block other sites from reading the replies. In development, the browser only talks to Vite, which forwards `/api` to the server (`vite.config.ts`), so everything is on one address.
- [ ] **Keep it that way in production.** Still to do: serve the built React app and the API from the same domain. If they ever have to live on different domains, allow **only** our own site's address. Never use `*`.
- [ ] **Login cookies are protected from other sites** (`SameSite`, `Secure`, `httpOnly`). Still to do as part of issue #27.

## 4. Rate limiting

- [x] **Search routes are limited.** Already handled: `server/rateLimit.ts`, used in `server/app.ts` for `/api/jobs` and `/api/careers`: 30 searches per minute per client, then `429` with `Retry-After`. Tested in `server/rateLimit.test.ts`.
- [ ] **The limiter sees each user's real IP address behind the host's proxy.** Still to do: most hosts put a proxy in front of the app, so every request would look like it came from the proxy and all users would share one limit. Set Express's `trust proxy` setting to match the host (in `server/app.ts`).
- [ ] **Limit login and signup attempts** so nobody can guess passwords quickly. Still to do with issue #27.
- [ ] **Decide whether the limiter's memory is enough.** It resets when the server restarts and isn't shared between servers (`server/rateLimit.ts`). That's fine for one server. Several servers would need a shared store such as Redis.

## 5. Input checks

- [x] **Applications are checked on the server**, not only in the form: required company and role, `http(s)` links only, known status and job type. Already handled: `server/applicationRepository.ts` (uses `src/lib/validation.ts`), tested in `server/applicationRepository.test.ts`.
- [x] **Search text is checked.** Already handled: `server/app.ts` (`readText`, `readPage`): required where needed, 100 characters max, page 1 to 50.
- [x] **No raw SQL.** Already handled: all database access goes through Prisma (`server/applicationRepository.ts`, `server/catalogRepository.ts`), so user input can't change a query (SQL injection).
- [x] **Outside data is cleaned before we show it.** Already handled: `server/adzuna.ts` strips HTML and only allows `http(s)` links (security analysis S4).
- [x] **Request bodies are capped.** Already handled: `express.json()` in `server/app.ts` refuses bodies over 100 KB (Express's default).
- [ ] **Add length limits to application fields** (company, role, location, industry, posting link). Partly done: they are required and checked for format, but a single field could still be up to 100 KB. Still to do in `src/lib/validation.ts`.
- [ ] **Add length limits to catalog filters** (`search`, `college`, `type`, `prefix`, and `:code` in `server/app.ts`). Still to do. Low risk, since Prisma handles them safely.

## 6. Error messages that don't leak details

- [x] **Unexpected errors get a general message.** Already handled: the error handler at the bottom of `server/app.ts` replies "Something went wrong on the server." and never sends stack traces or database errors to the browser.
- [x] **Logs don't include request addresses** (which could contain search text or, for Adzuna, keys). Already handled: `server/app.ts` only logs the error's type.
- [x] **Bad keys and outside service problems get friendly messages without the key.** Already handled: `server/errors.ts`, tested in `server/app.test.ts`.
- [ ] **Run with `NODE_ENV=production`.** Still to do on the host. This also makes Express and our libraries hide debugging details.

## 7. Database backups and file permissions

- [x] **Database files are never committed.** Already handled: `.gitignore` ignores `*.db`, `*.sqlite`, and related files.
- [ ] **Use a production database.** Still to do: SQLite (`prisma/schema.prisma`) is fine for one small server. A managed database with encryption at rest is safer for real student data (security analysis S5). Apply changes with `npx prisma migrate deploy`, not `migrate dev`.
- [ ] **Automatic backups, and a test that we can restore one.** Still to do.
- [ ] **If we keep SQLite: lock down the file.** Still to do: only the app's user account can read or write the database file (for example `chmod 600`), and it lives outside any folder the web server shares publicly.
- [ ] **The database user/login can only reach this app's tables.** Still to do (managed database).
- [ ] **Don't load the sample applications in production.** Still to do: `npm run db:seed` adds three sample applications (`prisma/seed.ts`). Production should only load the catalog.

## 8. Dependency updates (`npm audit`)

- [ ] **`npm audit` shows no high or critical problems.** Still to do. On December 8, 2026, `npm audit` reported **4 high** issues, all from the Prisma toolkit's own packages (`deepmerge-ts` and `effect`, used by `prisma` and `@prisma/config`). The fix is upgrading to Prisma 7, which is a major version with breaking changes. It needs its own branch and a full test run. Don't use `npm audit fix --force` without testing.
- [ ] **Keep packages updated**, for example by turning on Dependabot alerts in GitHub (repo Settings > Code security). Still to do.
- [x] **`package-lock.json` is committed**, so everyone installs the same versions. Already handled.

## 9. Logging

- [x] **Unexpected errors are logged without secrets.** Already handled: `server/app.ts`.
- [ ] **Log each request** (time, method, route, status code, how long it took) without search text, request bodies, cookies, or passwords. Still to do.
- [ ] **Log security events**: failed logins, `429` rate-limit replies, and `404`s for other users' applications. Still to do (with issue #27).
- [ ] **Keep logs somewhere private** with a time limit on how long they're kept. Still to do on the host.

## 10. AI assistant flag stays off

- [x] **The AI assistant is off by default.** Already handled: `src/config/features.ts` only turns it on when `VITE_ENABLE_AI_ASSISTANT` is exactly `true`. `.env.example` sets it to `false`, and no AI UI is built yet.
- [ ] **Check that production sets `VITE_ENABLE_AI_ASSISTANT=false` (or leaves it out) when building.** Still to do on the host. Vite bakes this value into the build, so check it before every deploy.
- [ ] **If the assistant is ever turned on, its API key stays on the server** (no `VITE_` prefix), behind a rate limit and a spending limit at the provider. Still to do, only if we turn it on.

## 11. Other things deployment needs

- [ ] **Change where the server listens.** `server/index.ts` only listens on `127.0.0.1` (this computer). On a host it usually needs `0.0.0.0` and the host's `PORT`, behind HTTPS.
- [ ] **Serve the built React app.** `npm run build` creates `dist/`, but in development the app is served by Vite (`npm run dev`), and the Express server doesn't serve `dist/` yet.
- [ ] **User accounts and per-user applications (issue #27).** Blocker, see the top of this page.
