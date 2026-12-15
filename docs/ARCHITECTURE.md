# Architecture

OpsLens is a three-tier MERN application.

```
Browser (React + Vite)  ──HTTPS/JSON──►  Express API  ──Mongoose──►  MongoDB
  React Router, Context      JWT auth        controllers → models
  Axios, Recharts            RBAC, validation
```

## Backend (`server/src`)

| Folder | Responsibility |
|---|---|
| `config/` | Environment loading (`env.js`), DB connection, shared enums (`constants.js`). |
| `models/` | Mongoose schemas: User, Service, Incident, Alert, ActivityLog, MonitoringMetric, Counter. |
| `validators/` | `express-validator` rule sets per resource. |
| `middleware/` | `auth` (JWT `protect` + `authorize(...roles)`), `validate`, `sanitize`, `rateLimiters`, central `error` handler. |
| `controllers/` | Request handling and business rules (status transitions, last-admin guard, permissions). |
| `services/` | `activityService` (audit log writer) and `monitoringService` (simulation engine). |
| `routes/index.js` | Single route table showing the role required for every endpoint. |
| `scripts/` | `seed.js` (idempotent demo data) and `e2e-check.js` (live workflow check). |
| `tests/` | Jest + Supertest integration tests against a real, isolated MongoDB database. |

### Request pipeline
`helmet → cors → morgan → json(100kb) → sanitize → rate-limit → route [protect → authorize → validators → validate → controller] → notFound → errorHandler`

### Authentication & authorization
* Passwords are hashed with bcrypt (cost 12). JWTs carry the user id and a `tokenVersion`.
* `tokenVersion` is incremented on password change, role change and deactivation, which invalidates previously issued tokens.
* Deactivated users are rejected on every request, even with a valid token.
* Authorization is enforced **at the API** with `authorize(...)`; incident modification additionally uses an ownership rule (see below). The UI only mirrors these rules.

### Incident permission model
| Action | ADMIN | ENGINEER | VIEWER |
|---|---|---|---|
| View | ✔ | ✔ | ✔ |
| Create | ✔ | ✔ | ✘ |
| Edit / assign / change status / add notes | ✔ | only if assigned to them **or** they created it | ✘ |
| Delete | ✔ | ✘ | ✘ |

The API returns a `permissions` object with each incident so the UI can show only valid controls.

### Status workflow
`Open → Investigating`, `Investigating → Resolved`, `Investigating → Open`, `Resolved → Investigating` (reopen). Anything else is a 400. Resolving requires resolution notes (≥ 5 chars). Every change appends to the incident's embedded `timeline` and writes an `ActivityLog` entry.

### Simulated monitoring
`monitoringService` generates synthetic CPU/memory/response-time/uptime readings with a mean-reverting random walk (plus `normal`, `stress`, `outage`, `mixed` scenarios). It evaluates health against **per-service thresholds**, raises de-duplicated alerts for the newest reading, and can optionally sync service status. Writes occur **only** when an ADMIN/ENGINEER calls `POST /api/monitoring/simulate` (rate-limited, max 24 readings per service per call) or when seeding. There is no background timer. Every metric is stored with `simulated: true` and every API response/UI page is labelled **SIMULATED DATA**.

## Frontend (`client/src`)

| Folder | Responsibility |
|---|---|
| `services/` | Axios instance (token injection, global 401 handling) and one typed-by-convention endpoint module. |
| `context/AuthContext.jsx` | Session state, login/register/logout, role helpers. |
| `routes/ProtectedRoute.jsx` | Auth + role-gated routes. |
| `hooks/` | `useFetch` (loading/error/reload, stale-response guard), `useListQuery` (filters + debounced search + pagination), `useDebounce`. |
| `components/common` | Badges, modals, pagination, filters, empty/error/loading states, form field. |
| `components/*` | Feature components (dashboard charts, service form, incident timeline…). |
| `pages/` | One component per screen. |

Primary data is never stored in `localStorage`; only the JWT is persisted there.

## Deployment shape
* Frontend → Vercel (static build, SPA rewrite in `client/vercel.json`).
* Backend → Render (`render.yaml`).
* Database → MongoDB Atlas.
* Local alternative → `docker-compose.yml` (Mongo + API + nginx-served client).
