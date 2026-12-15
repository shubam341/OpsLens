/**
 * Live end-to-end workflow check against a RUNNING server (default http://localhost:5000).
 * Requires seeded data:  npm run seed   then   npm start   then   npm run e2e
 * Walks the scenario from the project brief: Payment Service database failure.
 */
const base = process.env.API_URL || 'http://localhost:5000/api';
const email = process.env.SEED_ADMIN_EMAIL || 'admin@opslens.dev';
const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!Admin1';
const engPass = process.env.SEED_USER_PASSWORD || 'ChangeMe!User1';

let passed = 0;
const call = async (method, path, token, body) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json() };
};
const check = (name, cond, detail = '') => {
  if (!cond) { console.error(`  ✗ ${name} ${detail}`); process.exitCode = 1; throw new Error(`Failed: ${name}`); }
  passed += 1; console.log(`  ✓ ${name}`);
};

(async () => {
  console.log(`E2E against ${base}`);
  const login = await call('POST', '/auth/login', null, { email: 'maya.chen@opslens.dev', password: engPass });
  check('engineer logs in', login.status === 200, JSON.stringify(login.body));
  const eng = login.body.data.token;
  const adm = (await call('POST', '/auth/login', null, { email, password })).body.data.token;

  const before = (await call('GET', '/dashboard/summary', eng)).body.data;
  const services = (await call('GET', '/services?q=payment', eng)).body.data;
  check('payment service is visible', services.length >= 1);
  const svc = services[0];

  const users = (await call('GET', '/users/assignable', eng)).body.data;
  const raj = users.find((u) => u.email === 'raj.patel@opslens.dev');

  const created = await call('POST', '/incidents', eng, { title: `E2E: payment DB failure ${Date.now()}`, description: 'Payment DB refusing connections (e2e run)', service: svc.id, severity: 'Critical' });
  check('critical incident created', created.status === 201);
  const id = created.body.data.id;

  check('engineer assigns another engineer', (await call('PATCH', `/incidents/${id}/assign`, eng, { assignedTo: raj.id })).status === 200);
  check('note added', (await call('POST', `/incidents/${id}/notes`, eng, { content: 'Pool saturated at 200 connections' })).status === 201);
  check('Open → Resolved is rejected', (await call('PATCH', `/incidents/${id}/status`, eng, { status: 'Resolved', resolutionNotes: 'skip' })).status === 400);
  check('Open → Investigating', (await call('PATCH', `/incidents/${id}/status`, eng, { status: 'Investigating' })).body.data.status === 'Investigating');
  check('resolve without notes rejected', (await call('PATCH', `/incidents/${id}/status`, eng, { status: 'Resolved' })).status === 400);
  const resolved = await call('PATCH', `/incidents/${id}/status`, eng, { status: 'Resolved', resolutionNotes: 'Raised pool size and fixed leak in refund worker' });
  check('incident resolved', resolved.body.data.status === 'Resolved' && !!resolved.body.data.resolvedAt);
  const types = resolved.body.data.timeline.map((t) => t.type);
  check('timeline complete', ['created', 'assigned', 'note_added', 'status_changed', 'resolved'].every((t) => types.includes(t)), types.join(','));

  const after = (await call('GET', '/dashboard/summary', eng)).body.data;
  check('dashboard total incidents increased by 1', after.incidents.total === before.incidents.total + 1);
  check('dashboard resolved count increased by 1', after.incidents.resolved === before.incidents.resolved + 1);

  const logs = (await call('GET', `/activity?resourceType=Incident&limit=50`, eng)).body.data;
  check('activity log recorded resolution', logs.some((l) => l.action === 'INCIDENT_RESOLVED' && l.resourceId === id));

  const viewerRegister = await call('POST', '/auth/register', null, { name: 'E2E Viewer', email: `e2e${Date.now()}@test.dev`, password: 'Passw0rd!x', role: 'ADMIN' });
  check('public registration yields VIEWER even when ADMIN requested', viewerRegister.body.data.user.role === 'VIEWER');
  check('viewer cannot create incidents', (await call('POST', '/incidents', viewerRegister.body.data.token, { title: 'x y z', description: 'nope nope', service: svc.id, severity: 'Low' })).status === 403);

  check('admin deletes the e2e incident', (await call('DELETE', `/incidents/${id}`, adm)).status === 200);
  console.log(`\nAll ${passed} end-to-end checks passed.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
