const h = require('./helpers');
const Incident = require('../models/Incident');
const ActivityLog = require('../models/ActivityLog');

let admin; let eng; let viewer;
beforeAll(h.setup);
afterAll(h.teardown);
beforeEach(async () => {
  await h.clear();
  admin = await h.makeUser('ADMIN'); eng = await h.makeUser('ENGINEER'); viewer = await h.makeUser('VIEWER');
});

const payload = { name: 'Payment Service', team: 'Payments', category: 'API', environment: 'Production' };

describe('Service management', () => {
  test('admin can create, read, update and delete a service', async () => {
    const created = await h.api().post('/api/services').set(h.authed(admin.token)).send(payload);
    expect(created.status).toBe(201);
    expect(created.body.data.key).toBe('payment-service'); // derived from name
    const id = created.body.data.id;

    const got = await h.api().get(`/api/services/${id}`).set(h.authed(viewer.token));
    expect(got.status).toBe(200);
    expect(got.body.data.health.simulated).toBe(true);

    const upd = await h.api().patch(`/api/services/${id}`).set(h.authed(admin.token)).send({ status: 'Degraded', description: 'Updated' });
    expect(upd.body.data.status).toBe('Degraded');

    expect((await h.api().delete(`/api/services/${id}`).set(h.authed(admin.token))).status).toBe(200);
    expect((await h.api().get(`/api/services/${id}`).set(h.authed(admin.token))).status).toBe(404);
    expect(await ActivityLog.countDocuments({ resourceType: 'Service' })).toBe(3);
  });

  test('non-admins cannot create, update or delete services', async () => {
    const svc = await h.makeService();
    for (const u of [eng, viewer]) {
      expect((await h.api().post('/api/services').set(h.authed(u.token)).send(payload)).status).toBe(403);
      expect((await h.api().patch(`/api/services/${svc._id}`).set(h.authed(u.token)).send({ status: 'Down' })).status).toBe(403);
      expect((await h.api().delete(`/api/services/${svc._id}`).set(h.authed(u.token))).status).toBe(403);
    }
    expect((await h.api().get('/api/services').set(h.authed(viewer.token))).status).toBe(200);
  });

  test('validation: required fields, duplicate key, bad URL, threshold ordering', async () => {
    const hd = h.authed(admin.token);
    expect((await h.api().post('/api/services').set(hd).send({ name: 'X' })).status).toBe(422);
    expect((await h.api().post('/api/services').set(hd).send({ ...payload, endpointUrl: 'not a url' })).status).toBe(422);
    expect((await h.api().post('/api/services').set(hd).send({ ...payload, thresholds: { cpu: { warning: 90, critical: 70 } } })).status).toBe(422);
    await h.api().post('/api/services').set(hd).send(payload);
    expect((await h.api().post('/api/services').set(hd).send(payload)).status).toBe(409);
  });

  test('list supports search, filters and pagination', async () => {
    await h.makeService({ name: 'Alpha API', key: 'alpha-api', status: 'Down' });
    await h.makeService({ name: 'Beta Worker', key: 'beta-worker', environment: 'Staging' });
    await h.makeService({ name: 'Gamma DB', key: 'gamma-db', category: 'Database' });
    const hd = h.authed(viewer.token);
    expect((await h.api().get('/api/services?q=alpha').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/services?status=Down').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/services?environment=Staging').set(hd)).body.data).toHaveLength(1);
    const page = await h.api().get('/api/services?limit=2&page=2').set(hd);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ total: 3, totalPages: 2, page: 2 });
  });

  test('cannot delete a service with unresolved incidents', async () => {
    const svc = await h.makeService();
    const inc = await Incident.create({ title: 'Broken', description: 'Something broke', service: svc._id, severity: 'High', createdBy: admin.user._id });
    const blocked = await h.api().delete(`/api/services/${svc._id}`).set(h.authed(admin.token));
    expect(blocked.status).toBe(409);
    await Incident.updateOne({ _id: inc._id }, { status: 'Resolved' });
    expect((await h.api().delete(`/api/services/${svc._id}`).set(h.authed(admin.token))).status).toBe(200);
  });

  test('invalid ids return 422', async () => {
    expect((await h.api().get('/api/services/not-an-id').set(h.authed(admin.token))).status).toBe(422);
  });
});
