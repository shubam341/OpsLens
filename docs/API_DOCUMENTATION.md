# API documentation

Base URL: `http://localhost:5000/api` · JSON everywhere · Auth: `Authorization: Bearer <jwt>`.

Success: `{ "success": true, "data": …, "meta": {…}?, "message": "…"? }`
Error: `{ "success": false, "message": "…", "errors": [{ "field", "message" }]? }`

Status codes: 200/201 success · 400 business rule violated · 401 unauthenticated · 403 forbidden · 404 not found · 409 conflict · 422 validation · 429 rate limited.
List endpoints accept `page` and `limit` (max 100) and return `meta: { page, limit, total, totalPages }`.

Role column: A = ADMIN, E = ENGINEER, V = VIEWER. "Any" = any authenticated user.

## Auth
| Method & path | Roles | Body / notes |
|---|---|---|
| POST `/auth/register` | public | `{name, email, password}` → always creates a **VIEWER** (any `role` field is ignored). Returns `{user, token}`. |
| POST `/auth/login` | public | `{email, password}` → `{user, token}`. 401 generic message on failure; 403 if deactivated. |
| GET `/auth/me` | Any | Current user. |
| POST `/auth/logout` | Any | Records the event; client discards the token (stateless JWT). |
| PATCH `/auth/profile` | Any | `{name}` |
| PATCH `/auth/password` | Any | `{currentPassword, newPassword}` → new `token`; old tokens stop working. |

Password rule: 8–72 chars, at least one letter and one number. Auth endpoints are limited to 30 requests / 15 min / IP.

## Users
| Method & path | Roles | Notes |
|---|---|---|
| GET `/users` | A | Filters: `q`, `role`, `isActive`; paginated. |
| GET `/users/assignable` | A,E | Minimal `{id,name,email,role}` list of active engineers/admins for pickers. |
| GET `/users/:id` | A | Includes incident stats. |
| PATCH `/users/:id` | A | `{name?, email?, role?, isActive?}`. 409 if it would remove the last active admin; cannot change own role/status. |
| DELETE `/users/:id` | A | 409 if last admin or user is referenced by incidents. |

## Services
| Method & path | Roles | Notes |
|---|---|---|
| GET `/services` | Any | Filters: `q, status, environment, category`; `sort` (name/createdAt/status), `order`. Each row has `unresolvedIncidents`. |
| GET `/services/options` | Any | Lightweight list for dropdowns. |
| GET `/services/:id` | Any | Service + associated incidents + latest (simulated) metric + health overview. |
| POST `/services` | A | `{name, team, key?, description?, category?, environment?, endpointUrl?, status?, thresholds?}`. `key` defaults to a slug of `name`. 409 on duplicate key. |
| PATCH `/services/:id` | A | Any subset, including `thresholds.{cpu,memory,responseTime}.{warning,critical}` (warning < critical). |
| DELETE `/services/:id` | A | 409 if unresolved incidents exist. |

## Incidents
| Method & path | Roles | Notes |
|---|---|---|
| GET `/incidents` | Any | Filters: `q, status, severity, service, assignedTo` (`me｜unassigned｜<id>`); `sort` = `createdAt｜severity｜updatedAt`, `order`. |
| POST `/incidents` | A,E | `{title, description, service, severity, assignedTo?, alert?}`. Passing `alert` links that alert. |
| GET `/incidents/:id` | Any | Populated incident, `notes`, `timeline`, `linkedAlerts`, and `permissions`. |
| PATCH `/incidents/:id` | A, or E if assigned/creator | `{title?, description?, severity?, service?}` |
| DELETE `/incidents/:id` | A | |
| PATCH `/incidents/:id/assign` | A, or E if assigned/creator | `{assignedTo: <userId｜null>}`; assignee must be an active ENGINEER/ADMIN. |
| PATCH `/incidents/:id/status` | A, or E if assigned/creator | `{status, resolutionNotes?}`; transitions validated; notes required for `Resolved`. |
| POST `/incidents/:id/notes` | A, or E if assigned/creator | `{content}` |

## Alerts
| Method & path | Roles | Notes |
|---|---|---|
| GET `/alerts` | Any | Filters: `q, severity, acknowledged, service`; `meta.unacknowledged` = global unread count. |
| GET `/alerts/unread-count` | Any | `{unacknowledged}` |
| GET `/alerts/:id` | Any | |
| PATCH `/alerts/:id/acknowledge` | A,E | 409 if already acknowledged. |
| PATCH `/alerts/:id/link-incident` | A,E | `{incidentId: <id｜null>}`; incident must be on the same service. |

## Monitoring (all data simulated)
| Method & path | Roles | Notes |
|---|---|---|
| GET `/monitoring/metrics?hours=24` | Any | Per-service latest/average readings + aggregated time series. |
| GET `/monitoring/services/:serviceId?hours=24` | Any | Service history, stats, thresholds. |
| POST `/monitoring/simulate` | A,E | `{serviceId?, scenario?: mixed｜normal｜stress｜outage, count?: 1–24, updateServiceStatus?: bool}`. Rate-limited to 20/min. |

## Dashboard
| Method & path | Roles | Notes |
|---|---|---|
| GET `/dashboard/summary` | Any | Service/incident/alert counts, recent incidents/alerts/activity. |
| GET `/dashboard/analytics?days=14` | Any | Severity & status distributions, created/resolved trend, service health, hourly CPU/memory/response-time trends. |

## Activity
| Method & path | Roles | Notes |
|---|---|---|
| GET `/activity` | Any | Filters: `q, resourceType, user, action, from, to` (ISO dates); `meta.actions` lists distinct actions. |

## Other
`GET /health` — unauthenticated liveness check.
Unauthenticated requests to unknown `/api/*` paths return 401 (they do not reveal which routes exist); authenticated ones get a JSON 404.
