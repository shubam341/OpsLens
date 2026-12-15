# Known limitations

* **Monitoring is simulated.** No real cloud, APM or uptime tool is connected. The `endpointUrl` on a service is stored but never contacted.
* **No real-time push.** The UI polls the unacknowledged-alert count every 60 s and on navigation; it does not use WebSockets.
* **Stateless logout.** JWTs cannot be revoked individually; logout discards the token client-side. Password change, role change and deactivation invalidate old tokens through `tokenVersion`.
* **No password recovery.** The app does not send email, so the "Forgot password" page is an honest notice, not a recovery flow.
* **No email/Slack notifications** for incidents or alerts.
* **Token storage.** The JWT lives in `localStorage`, which is exposed to XSS. An httpOnly-cookie design would be stronger but needs CSRF handling and same-site hosting.
* **Permission interpretation.** The brief says engineers "update assigned incidents" but also walks through an engineer creating and assigning an incident. OpsLens lets an engineer modify an incident they **created or are assigned to**. Engineers may also acknowledge/link alerts. Activity logs are readable by all signed-in users. Change `canManage` in `incidentController.js` and the `authorize(...)` calls in `routes/index.js` if you want stricter rules.
* **Cascade delete.** Deleting a service removes its resolved incident history, alerts and metrics.
* **Metric growth.** Simulated metrics are not pruned automatically; add a TTL index on `MonitoringMetric.timestamp` for long-running deployments.
* **Screenshots.** The build environment had no browser, so no screenshots are included; the `screenshots/` folder is for you to fill.
* **Docker and cloud deployment were not executed.** `docker-compose.yml`, `render.yaml` and `vercel.json` are provided but untested here (no Docker daemon, no cloud accounts). The app has **not** been deployed.
* **Code0 has not been used by the author of this code**; see `CODE0_USAGE.md`.
* Frontend has no code-splitting by route (vendor chunks are split), and test coverage for pages other than login, dashboard, service form and incidents is limited to build-time compilation and the API-level tests.
