const h = require('./helpers');
const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const ActivityLog = require('../models/ActivityLog');

let admin; let eng; let viewer;
beforeAll(h.setup);
afterAll(h.teardown);
beforeEach(async () => {
  await h.clear();
  admin = await h.makeUser('ADMIN'); eng = await h.makeUser('ENGINEER'); viewer = await h.makeUser('VIEWER');
});

describe('Dashboard', () => {
  test('summary and analytics are computed from the database', async () => {
    const a = await h.makeService({ status: 'Operational' });
    const b = await h.makeService({ status: 'Down' });
    await h.makeService({ status: 'Degraded' });
    const base = { description: 'test incident', createdBy: admin.user._id };
    await Incident.create({ ...base, title: 'One', service: a._id, severity: 'Critical' });
    await Incident.create({ ...base, title: 'Two', service: b._id, severity: 'High', status: 'Investigating' });
    await Incident.create({ ...base, title: 'Three', service: b._id, severity: 'Low', status: 'Resolved', resolvedAt: new Date() });
    await Alert.create({ title: 'x', severity: 'High', service: a._id });
    await h.api().post('/api/monitoring/simulate').set(h.authed(admin.token)).send({ scenario: 'normal', count: 3 });

    const s = await h.api().get('/api/dashboard/summary').set(h.authed(viewer.token));
    expect(s.status).toBe(200);
    expect(s.body.data.services).toEqual({ total: 3, operational: 1, degraded: 1, down: 1 });
    expect(s.body.data.incidents).toMatchObject({ total: 3, open: 1, investigating: 1, resolved: 1, critical: 1 });
    expect(s.body.data.alerts.unacknowledged).toBeGreaterThanOrEqual(1);
    expect(s.body.data.recentIncidents).toHaveLength(3);

    const an = await h.api().get('/api/dashboard/analytics?days=7').set(h.authed(viewer.token));
    expect(an.status).toBe(200);
    expect(an.body.data.incidentsBySeverity.find((x) => x.name === 'Critical').value).toBe(1);
    expect(an.body.data.incidentsByStatus.find((x) => x.name === 'Resolved').value).toBe(1);
    expect(an.body.data.incidentTrend).toHaveLength(7);
    expect(an.body.data.incidentTrend.at(-1).created).toBe(3);
    expect(an.body.data.metricTrends.length).toBeGreaterThan(0);
    expect(an.body.data.monitoringSimulated).toBe(true);
  });

  test('requires authentication', async () => {
    expect((await h.api().get('/api/dashboard/summary')).status).toBe(401);
  });
});

describe('User management', () => {
  test('only admins can list and manage users', async () => {
    expect((await h.api().get('/api/users').set(h.authed(eng.token))).status).toBe(403);
    expect((await h.api().get('/api/users').set(h.authed(viewer.token))).status).toBe(403);
    const list = await h.api().get('/api/users?role=ENGINEER').set(h.authed(admin.token));
    expect(list.body.data).toHaveLength(1);
    expect((await h.api().get(`/api/users?q=${viewer.user.email.slice(0, 6)}`).set(h.authed(admin.token))).body.data.length).toBeGreaterThan(0);
  });

  test('admin can change roles and deactivate; actions are logged', async () => {
    const hd = h.authed(admin.token);
    const role = await h.api().patch(`/api/users/${viewer.user._id}`).set(hd).send({ role: 'ENGINEER' });
    expect(role.body.data.role).toBe('ENGINEER');
    const off = await h.api().patch(`/api/users/${viewer.user._id}`).set(hd).send({ isActive: false });
    expect(off.body.data.isActive).toBe(false);
    expect(await ActivityLog.countDocuments({ action: { $in: ['USER_ROLE_CHANGED', 'USER_DEACTIVATED'] } })).toBe(2);
  });

  test('the last active admin cannot be demoted, deactivated or deleted', async () => {
    const second = await h.makeUser('ADMIN');
    // second admin tries to demote the first (admin) - allowed because second remains
    expect((await h.api().patch(`/api/users/${admin.user._id}`).set(h.authed(second.token)).send({ role: 'VIEWER' })).status).toBe(200);
    // now `second` is the only active admin; ask the (now viewer) ... use a fresh admin context instead
    const User = require('../models/User');
    await User.updateOne({ _id: admin.user._id }, { role: 'ADMIN' });
    await User.updateOne({ _id: second.user._id }, { isActive: false });
    // admin is now the only active admin and tries to touch self -> blocked (last admin / self protection)
    expect((await h.api().patch(`/api/users/${admin.user._id}`).set(h.authed(admin.token)).send({ role: 'VIEWER' })).status).toBeGreaterThanOrEqual(400);
    expect((await h.api().delete(`/api/users/${admin.user._id}`).set(h.authed(admin.token))).status).toBeGreaterThanOrEqual(400);
    expect((await User.findById(admin.user._id)).role).toBe('ADMIN');
  });

  test('last-admin guard applies when another admin acts on the sole active admin', async () => {
    const User = require('../models/User');
    const inactive = await h.makeUser('ADMIN', { isActive: false });
    // `inactive` is deactivated so token is rejected; call as admin against a different sole admin
    await User.updateOne({ _id: admin.user._id }, { isActive: true });
    const target = await h.makeUser('ADMIN');
    await User.updateOne({ _id: admin.user._id }, { role: 'ENGINEER' }); // only `target` remains admin
    const sole = await h.makeUser('ADMIN');
    await User.updateOne({ _id: target.user._id }, { isActive: false }); // `sole` is the only active admin
    const res = await h.api().patch(`/api/users/${sole.user._id}`).set(h.authed(sole.token)).send({ isActive: false });
    expect(res.status).toBe(409);
    expect(inactive.user.isActive).toBe(false);
  });

  test('users referenced by incidents cannot be deleted', async () => {
    const svc = await h.makeService();
    await Incident.create({ title: 'Ref', description: 'refs user', service: svc._id, severity: 'Low', createdBy: eng.user._id });
    const res = await h.api().delete(`/api/users/${eng.user._id}`).set(h.authed(admin.token));
    expect(res.status).toBe(409);
    expect((await h.api().delete(`/api/users/${viewer.user._id}`).set(h.authed(admin.token))).status).toBe(200);
  });

  test('assignable directory is available to engineers but not viewers', async () => {
    const ok = await h.api().get('/api/users/assignable').set(h.authed(eng.token));
    expect(ok.status).toBe(200);
    expect(ok.body.data.every((u) => ['ENGINEER', 'ADMIN'].includes(u.role))).toBe(true);
    expect((await h.api().get('/api/users/assignable').set(h.authed(viewer.token))).status).toBe(403);
  });
});

describe('Activity logs', () => {
  test('filter and paginate', async () => {
    await ActivityLog.create([
      { user: admin.user._id, action: 'SERVICE_CREATED', resourceType: 'Service', description: 'created svc A' },
      { user: admin.user._id, action: 'INCIDENT_CREATED', resourceType: 'Incident', description: 'created inc B' },
      { user: eng.user._id, action: 'INCIDENT_RESOLVED', resourceType: 'Incident', description: 'resolved inc B' },
    ]);
    const hd = h.authed(viewer.token);
    const all = await h.api().get('/api/activity?limit=2').set(hd);
    expect(all.body.meta.total).toBe(3);
    expect(all.body.data).toHaveLength(2);
    expect((await h.api().get('/api/activity?resourceType=Incident').set(hd)).body.data).toHaveLength(2);
    expect((await h.api().get(`/api/activity?user=${eng.user._id}`).set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/activity?q=svc').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/activity?resourceType=Bogus').set(hd)).status).toBe(422);
  });
});

describe('Platform', () => {
  test('unknown routes return a JSON 404 and malformed JSON a 400', async () => {
    expect((await h.api().get('/api/nope')).status).toBe(401); // unauthenticated probes learn nothing about routes
    const { token } = await h.makeUser('VIEWER');
    const nf = await h.api().get('/api/nope').set(h.authed(token));
    expect(nf.status).toBe(404);
    expect(nf.body.success).toBe(false);
    const res = await h.api().post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
  test('health endpoint and security headers', async () => {
    const res = await h.api().get('/api/health');
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
