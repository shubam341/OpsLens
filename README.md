# OpsLens — Engineering Incident & Service Health Management Platform

A full-stack MERN application for managing services, technical incidents, engineers, alerts and service health from one dashboard.
Built for the Frigga Cloud Labs Software Developer Intern assessment.

> **Monitoring data is simulated.** OpsLens does not connect to any real cloud infrastructure; every metric and monitoring alert is synthetic and labelled **SIMULATED DATA** in the UI and API.
> The app has **not** been deployed, and Code0 usage is **not yet recorded** (see [Code0](#21-code0-usage)).

## 1. Overview
OpsLens gives engineering teams one place to see which services are healthy, report and investigate incidents, assign owners, record resolutions and review a complete audit trail.

## 2. Problem statement
When a service fails, teams lose time to scattered chat threads, unclear ownership and no record of what was tried. Leaders lack a live view of system health.

## 3. Solution
Services, incidents, alerts, monitoring and an activity log in one role-aware app. A validated incident workflow (Open → Investigating → Resolved, with reopening) captures notes, assignment and resolution, while a dashboard computed from MongoDB shows the current picture.

## 4. Features
* JWT auth, bcrypt hashing, token invalidation, rate limiting; public sign-up is always **VIEWER**.
* RBAC enforced in the API (ADMIN / ENGINEER / VIEWER) and mirrored in the UI.
* **Services:** CRUD, search, status/environment/category filters, pagination, per-service alert thresholds, associated incidents, health overview; deletion blocked while incidents are unresolved.
* **Incidents:** create/edit/delete, assignment, validated status transitions, investigation notes, mandatory resolution notes, reopen, full timeline, search, filters, sort by date/severity, pagination, create-from-alert.
* **Monitoring (simulated):** controlled simulation endpoint (no background writers), scenarios, history charts, health, uptime, threshold-based alert generation with de-duplication.
* **Alerts:** list, filter, search, detail, acknowledge, link/unlink to incidents, unread badge.
* **Dashboard:** 10 stat cards and 7 charts, all from MongoDB aggregations.
* **Users (admin):** search, role/status filters, role changes, activate/deactivate, safe delete, last-admin protection.
* **Activity log:** registration, login/logout, service/incident/alert/user actions with filters and pagination.
* Responsive UI, toasts, confirm dialogs, loading/empty/error states.

## 5. Technologies
Frontend: React 18, Vite, JavaScript, Tailwind CSS 3, React Router 7, Axios, Recharts, Lucide React, Context API, React Hook Form, react-hot-toast.
Backend: Node.js, Express 4, MongoDB, Mongoose 8, JWT, bcryptjs, express-validator, Helmet, CORS, express-rate-limit, Morgan.
Testing: Jest, Supertest, Vitest, React Testing Library.

## 6. Architecture & folder structure
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
opslens/
├── client/            React app (src/{components,pages,layouts,context,hooks,routes,services,utils}, tests/)
├── server/            Express API (src/{config,controllers,middleware,models,routes,services,validators,utils,scripts,tests})
├── docs/              ARCHITECTURE, API_DOCUMENTATION, DATABASE_SCHEMA, TESTING, CODE0_USAGE, LIMITATIONS
├── screenshots/       (add your own)
├── docker-compose.yml
├── render.yaml        Render blueprint (API)
└── package.json       root scripts
```

## 7. Database design
Collections: User, Service, Incident, Alert, ActivityLog, MonitoringMetric (+ Counter for INC-/ALT- ids). Details in [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md).

## 8. API
Full reference in [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

## 9. Prerequisites
Node.js ≥ 18 (developed on 22), npm, and either a local MongoDB 6+ or a MongoDB Atlas connection string (or Docker).

## 10. Installation
```bash
git clone <your-repo> opslens && cd opslens   # or unzip OpsLens-Complete-Project.zip
npm run install:all          # installs server + client
npm install                  # (optional) root dev tool: concurrently
```

## 11. Environment setup
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env      # optional for local dev
```
Edit `server/.env`:
* `MONGO_URI` — local (`mongodb://127.0.0.1:27017/opslens`) or Atlas.
* `JWT_SECRET` — generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
* `CLIENT_URL` — allowed browser origin(s), comma-separated.
* `SEED_*` — development seed credentials. `.env` files are git-ignored; never commit secrets.

## 12. MongoDB setup
* **Local:** install MongoDB Community and start `mongod` (default port 27017).
* **Docker:** `docker run -d -p 27017:27017 --name opslens-mongo mongo:7`.
* **Atlas:** create a free cluster, add a DB user, allow your IP (or `0.0.0.0/0` for demos), copy the `mongodb+srv://…` string into `MONGO_URI`.

## 13. Seeding demo data
```bash
npm run seed
```
Creates 1 admin, 3 engineers, 1 viewer, 5 services, 9 incidents, 9 alerts, ~480 simulated metrics and sample activity. It is safe to re-run (it looks records up by natural keys and doesn't duplicate). In `NODE_ENV=production` it refuses to run without explicit `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD`.

## 14. Running
```bash
npm run dev            # API on :5000 and client on :5173 together
# or separately:
npm run dev:server
npm run dev:client
```
Open http://localhost:5173. The Vite dev server proxies `/api` to the API.
Production-style: `npm run build`, then `npm start --prefix server`.

## 15. Demo credentials (development only — change before any shared use)
| Role | Email | Password |
|---|---|---|
| ADMIN | `admin@opslens.dev` | `ChangeMe!Admin1` |
| ENGINEER | `maya.chen@opslens.dev` (also `raj.patel@…`, `lena.fischer@…`) | `ChangeMe!User1` |
| VIEWER | `viewer@opslens.dev` | `ChangeMe!User1` |

These are placeholders from `.env.example`; set your own `SEED_*` values to change them.

## 16. Demo walkthrough (the brief's scenario)
1. Log in as `maya.chen@opslens.dev`; open **Dashboard** — Payment Service shows **Down**.
2. **Incidents → Report incident**: Payment Service, Critical, title "Payment database connection failure".
3. Assign an engineer, then **Start investigating**, add investigation notes.
4. **Resolve…** — resolution notes are mandatory.
5. Review the **timeline**; the **Dashboard** counts update; **Activity logs** show every step.
6. **Monitoring → Run simulation** (scenario *Outage*) to generate simulated alerts, then open **Alerts** → *Create incident from alert*.

## 17. Testing
```bash
npm run test:server    # 43 tests, needs a running MongoDB (uses an isolated test DB)
npm run test:client    # 25 tests
npm run e2e --prefix server   # live workflow check (needs seeded DB + running API)
```
Results and scope: [docs/TESTING.md](docs/TESTING.md).

## 18. Screenshots
None included — the build environment had no browser. Add yours to `screenshots/` and link them here.

## 19. Docker
```bash
docker compose up --build
docker compose exec server node src/scripts/seed.js
# open http://localhost:8080
```
Provided but **not executed** during development (no Docker daemon was available).

## 20. Deployment (Vercel + Render + Atlas)
Not yet deployed. Steps:
1. **Atlas:** create the cluster/user, allow network access, copy the connection string.
2. **Render (API):** New → Blueprint (uses `render.yaml`) or a Web Service with root `server`, build `npm ci --omit=dev`, start `npm start`. Set `MONGO_URI`, `CLIENT_URL` (your Vercel URL, e.g. `https://opslens.vercel.app`), `JWT_SECRET` (generated), `NODE_ENV=production`. Health check: `/api/health`.
3. **Seed once** (from your machine): `MONGO_URI=<atlas-uri> NODE_ENV=production SEED_ADMIN_PASSWORD=… SEED_USER_PASSWORD=… npm run seed`.
4. **Vercel (client):** import the repo, root directory `client`, framework Vite, build `npm run build`, output `dist`. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api`. `client/vercel.json` provides the SPA rewrite.
5. **CORS:** `CLIENT_URL` on Render must exactly match the Vercel origin (no trailing slash).
Note: Render's free tier sleeps when idle; the first request can take ~30 s.

## 21. Code0 usage
**Not yet completed.** The assessment requires you to use the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) is a clearly marked pending template with suggested activities; fill it in only with what you really did.

## 22. AI-assisted development experience
This codebase was produced by Claude (Anthropic) acting as an autonomous development agent, then verified by executing the test suites against a real MongoDB. That process surfaced and fixed a genuine bug (JWT invalidation after password change) and shaped decisions such as the Mongoose 9 upgrade being reverted when it couldn't be verified. Add your own reflection here after reviewing the code yourself — be ready to explain every module in a demo.

## 23. Known limitations
See [docs/LIMITATIONS.md](docs/LIMITATIONS.md). Highlights: simulated monitoring only; stateless JWT logout; no email/password recovery; Mongoose 8 driver advisories pending an upgrade you should verify; Docker/deploy configs untested; no screenshots.

## 24. Future improvements
WebSocket live updates, email/Slack notifications, httpOnly-cookie sessions, TTL index for metrics, route-level code splitting, Playwright E2E tests, real monitoring integrations (Prometheus/CloudWatch), on-call schedules and SLA tracking.
