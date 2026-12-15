# Testing

Everything below was **actually executed** in the build environment (Node 22, MongoDB 8.3.18 started locally from conda-forge). Re-run them yourself with the commands shown.

## Results (last run)

| Suite | Command | Result |
|---|---|---|
| Backend integration (Jest + Supertest, real MongoDB, isolated `opslens_test` DB) | `npm run test:server` | **5 suites, 43 tests passed** |
| Frontend (Vitest + React Testing Library) | `npm run test:client` | **4 files, 25 tests passed** |
| Live end-to-end workflow against a running API + seeded DB | `npm run e2e --prefix server` | **16 checks passed** |
| Idempotent seeding (run twice) | `npm run seed` | Same record counts on both runs |
| Backend syntax check (`node --check` on every file) | `npm run check --prefix server` | passed |
| Frontend production build | `npm run build` | passed (`vite build`) |
| Built client served via `vite preview` and proxying `/api` to the running API (health + login via curl) | manual | passed |

### Not executed
* **Docker / docker-compose** — no Docker daemon in the build environment.
* **Browser-level (Cypress/Playwright) tests and screenshots** — no browser available.
* **Cloud deployment** (Vercel/Render/Atlas) — not deployed.

### Dependency audit
* Client: `npm audit --omit=dev` → 0 vulnerabilities (after upgrading to React Router 7).
* Server: `npm audit --omit=dev` reports advisories in the MongoDB Node driver pulled in by **Mongoose 8** (SRV validation, timeout reply exposure, OIDC). The fix is Mongoose 9. An upgrade was attempted but **could not be verified** against the local MongoDB test server (the new driver's handshake was rejected by that server build), so the tested Mongoose 8 was kept. Before production use, upgrade (`npm i mongoose@^9 --prefix server`), run `npm run test:server` against your MongoDB/Atlas test database, and redeploy. Model hooks are already written as plain async functions, which Mongoose 9 requires.

## What the backend tests cover
* **Auth:** registration (always VIEWER, ADMIN request ignored, hash stored), validation, duplicates, login success/failure (generic message), deactivated accounts, protected routes, password change invalidating old tokens, logout logging.
* **RBAC:** viewer/engineer/admin permissions on services, incidents, alerts, users, monitoring.
* **Services:** CRUD, derived identifier, validation (name, URL, thresholds, duplicate key), search/filter/pagination, delete blocked by unresolved incidents.
* **Incidents:** full lifecycle, every valid/invalid transition, resolution notes required, assignment rules, creator/assignee ownership, admin-only delete, search/filter/sort-by-severity/pagination, create-from-alert linking, NoSQL-injection payload stripping.
* **Alerts:** list/filter/search, acknowledge (and double-acknowledge 409), link/unlink with same-service rule, unread counts.
* **Monitoring:** threshold evaluation, permission gate, bounded writes, `simulated` flag, de-duplicated alerts, optional service status sync, overview and service detail.
* **Dashboard:** counts and chart data computed from DB records.
* **Users/Activity:** role changes, deactivation, last-admin protection, referenced-user deletion block, assignable directory, activity filtering/pagination.
* **Platform:** JSON 404, malformed JSON 400, security headers.

A real defect found and fixed by these tests: `tokenVersion` was `select:false`, so token invalidation after a password change silently didn't work.

## What the frontend tests cover
Login form validation/server error/success, protected & role-gated routes, invalid-session handling, dashboard loading/data/error states, service form validation and payload, incident creation (validation, success, server error), incident status workflow (allowed transitions only, Open→Investigating, resolution notes required, reopen, read-only users, adding notes, load error).

## Running the tests
```bash
# MongoDB must be running locally (or set MONGO_URI_TEST). Tests use their own database and drop it afterwards.
npm run test:server
npm run test:client
# live E2E (needs: npm run seed, then npm start in another terminal)
npm run e2e --prefix server
```
