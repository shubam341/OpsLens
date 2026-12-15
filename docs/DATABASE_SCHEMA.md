# Database schema (MongoDB / Mongoose)

All collections use `timestamps` (`createdAt`, `updatedAt`) unless noted. API output maps `_id` → `id`.

## User
| Field | Type | Notes |
|---|---|---|
| name | String (2–80) | required |
| email | String | required, unique, lowercase, format-validated |
| password | String | bcrypt hash, `select: false` |
| role | Enum `ADMIN｜ENGINEER｜VIEWER` | default `VIEWER`, indexed |
| isActive | Boolean | default true, indexed |
| tokenVersion | Number | `select: false`; bump invalidates JWTs |
| lastLoginAt | Date | |

Indexes: `email` (unique), `role`, `isActive`, text on `name,email`.

## Service
| Field | Type | Notes |
|---|---|---|
| name | String (2–80) | required |
| key | String | required, **unique** identifier, `^[a-z0-9]+(-[a-z0-9]+)*$` |
| description | String ≤ 500 | |
| category | Enum | API, Database, Frontend, Infrastructure, Messaging, Security, Other |
| environment | Enum | Production, Staging, Development |
| team | String | owner team, required |
| endpointUrl | String | optional, http(s) only; never called by OpsLens |
| status | Enum | Operational, Degraded, Down |
| thresholds | `{cpu, memory, responseTime}` each `{warning, critical}` | defaults 70/90, 75/90, 500/1000 |
| createdBy | ObjectId → User | |

## Incident
| Field | Type | Notes |
|---|---|---|
| incidentId | String | unique, `INC-####` from atomic counter |
| title / description | String | required |
| service | ObjectId → Service | required, indexed |
| severity | Enum Low/Medium/High/Critical | indexed |
| severityRank | Number | internal, enables correct severity sorting |
| status | Enum Open/Investigating/Resolved | indexed |
| assignedTo | ObjectId → User | nullable |
| createdBy | ObjectId → User | required |
| resolutionNotes / resolvedAt / resolvedBy | String / Date / ObjectId | set on resolve, cleared on reopen (`resolvedAt`, `resolvedBy`) |
| notes[] | `{author, content, createdAt}` | investigation notes |
| timeline[] | `{type, actor, message, createdAt}` | `created, assigned, status_changed, note_added, updated, resolved, reopened, alert_linked` |

Indexes: `incidentId` (unique), `service+status`, `createdAt`, text on `title,description,incidentId`.

## Alert
`alertId` (unique `ALT-####`), `title`, `description`, `severity`, `service` → Service, `incident` → Incident (nullable), `source` (`SIMULATED_MONITORING｜MANUAL`), `metric`, `value`, `threshold`, `acknowledged`, `acknowledgedBy` → User, `acknowledgedAt`.

## ActivityLog (`createdAt` only)
`user` → User, `action` (e.g. `INCIDENT_RESOLVED`), `resourceType` (User, Service, Incident, Alert, Monitoring, Auth), `resourceId`, `description`, `metadata`.
Indexes: `createdAt`, `resourceType+resourceId`, `user`, `action`.

## MonitoringMetric (no timestamps option; has `timestamp`)
`service` → Service, `cpu` (0–100), `memory` (0–100), `responseTime` (ms), `uptime` (0–100), `health` (`healthy｜warning｜critical`), `simulated` (always true), `timestamp`.
Indexes: `service+timestamp`, `timestamp`.

## Counter
`{_id: 'incident'｜'alert', seq}` — atomic `$inc` sequence for human-readable ids.

## Referential rules enforced in code
* Services with unresolved incidents cannot be deleted; deleting a service cascades to its resolved incidents, alerts and metrics.
* Users referenced by incidents (created, or assigned and unresolved) cannot be deleted — deactivate instead.
* The last active ADMIN cannot be demoted, deactivated or deleted.
* Deleting an incident unlinks any alerts pointing at it.
