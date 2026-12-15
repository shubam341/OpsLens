const h = require('./helpers');
const ActivityLog = require('../models/ActivityLog');
const Alert = require('../models/Alert');

let admin; let eng; let eng2; let viewer; let svc;
beforeAll(h.setup);
afterAll(h.teardown);
beforeEach(async () => {
  await h.clear();
  admin = await h.makeUser('ADMIN'); eng = await h.makeUser('ENGINEER'); eng2 = await h.makeUser('ENGINEER'); viewer = await h.makeUser('VIEWER');
  svc = await h.makeService({ name: 'Payment Service', key: 'payment-service' });
});

const mk = (user, extra = {}) =>
  h.api().post('/api/incidents').set(h.authed(user.token)).send({
    title: 'DB connection failure', description: 'Payment DB refusing connections', service: String(svc._id), severity: 'Critical', ...extra,
  });

describe('Incident workflow', () => {
  test('full lifecycle: create → assign → note → investigate → resolve → reopen', async () => {
    const created = await mk(eng);
    expect(created.status).toBe(201);
    expect(created.body.data.incidentId).toMatch(/^INC-\d+$/);
    expect(created.body.data.status).toBe('Open');
    const id = created.body.data.id;
    const hd = h.authed(eng.token);

    const assigned = await h.api().patch(`/api/incidents/${id}/assign`).set(hd).send({ assignedTo: String(eng2.user._id) });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.assignedTo.name).toBe(eng2.user.name);

    // creator keeps access; assignee also gets access
    const note = await h.api().post(`/api/incidents/${id}/notes`).set(h.authed(eng2.token)).send({ content: 'Pool maxed out at 200 connections' });
    expect(note.status).toBe(201);
    expect(note.body.data.notes).toHaveLength(1);

    const inv = await h.api().patch(`/api/incidents/${id}/status`).set(h.authed(eng2.token)).send({ status: 'Investigating' });
    expect(inv.body.data.status).toBe('Investigating');

    const res = await h.api().patch(`/api/incidents/${id}/status`).set(h.authed(eng2.token))
      .send({ status: 'Resolved', resolutionNotes: 'Raised pool size and fixed leak' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Resolved');
    expect(res.body.data.resolvedAt).toBeTruthy();
    expect(res.body.data.resolutionNotes).toMatch(/leak/);

    const reopened = await h.api().patch(`/api/incidents/${id}/status`).set(h.authed(admin.token)).send({ status: 'Investigating' });
    expect(reopened.body.data.status).toBe('Investigating');
    expect(reopened.body.data.resolvedAt).toBeNull();

    const types = reopened.body.data.timeline.map((t) => t.type);
    expect(types).toEqual(['created', 'assigned', 'note_added', 'status_changed', 'resolved', 'reopened']);

    const actions = (await ActivityLog.find({ resourceId: id })).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining([
      'INCIDENT_CREATED', 'INCIDENT_ASSIGNED', 'INCIDENT_NOTE_ADDED', 'INCIDENT_STATUS_CHANGED', 'INCIDENT_RESOLVED', 'INCIDENT_REOPENED',
    ]));
  });

  test('status transitions are validated', async () => {
    const { body } = await mk(admin);
    const id = body.data.id; const hd = h.authed(admin.token);
    const bad = await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Resolved', resolutionNotes: 'skipping' });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/Invalid status transition/);
    expect((await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Open' })).status).toBe(400);
    await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Investigating' });
    expect((await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Open' })).body.data.status).toBe('Open');
  });

  test('resolution notes are required to resolve', async () => {
    const { body } = await mk(admin);
    const id = body.data.id; const hd = h.authed(admin.token);
    await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Investigating' });
    const res = await h.api().patch(`/api/incidents/${id}/status`).set(hd).send({ status: 'Resolved' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Resolution notes/);
  });

  test('viewers are read-only; unrelated engineers cannot modify', async () => {
    const { body } = await mk(eng);
    const id = body.data.id;
    expect((await mk(viewer)).status).toBe(403);
    expect((await h.api().patch(`/api/incidents/${id}`).set(h.authed(viewer.token)).send({ title: 'hack' })).status).toBe(403);
    expect((await h.api().post(`/api/incidents/${id}/notes`).set(h.authed(viewer.token)).send({ content: 'hi there' })).status).toBe(403);
    expect((await h.api().get(`/api/incidents/${id}`).set(h.authed(viewer.token))).status).toBe(200);
    // eng2 is neither creator nor assignee
    expect((await h.api().patch(`/api/incidents/${id}/status`).set(h.authed(eng2.token)).send({ status: 'Investigating' })).status).toBe(403);
    expect((await h.api().patch(`/api/incidents/${id}/assign`).set(h.authed(eng2.token)).send({ assignedTo: String(eng2.user._id) })).status).toBe(403);
  });

  test('only admins delete incidents', async () => {
    const { body } = await mk(eng); const id = body.data.id;
    expect((await h.api().delete(`/api/incidents/${id}`).set(h.authed(eng.token))).status).toBe(403);
    expect((await h.api().delete(`/api/incidents/${id}`).set(h.authed(admin.token))).status).toBe(200);
    expect((await h.api().get(`/api/incidents/${id}`).set(h.authed(admin.token))).status).toBe(404);
  });

  test('assignment rejects viewers and unknown users', async () => {
    const { body } = await mk(admin); const id = body.data.id; const hd = h.authed(admin.token);
    expect((await h.api().patch(`/api/incidents/${id}/assign`).set(hd).send({ assignedTo: String(viewer.user._id) })).status).toBe(400);
    expect((await h.api().patch(`/api/incidents/${id}/assign`).set(hd).send({ assignedTo: '64b7f0f0f0f0f0f0f0f0f0f0' })).status).toBe(400);
    const un = await h.api().patch(`/api/incidents/${id}/assign`).set(hd).send({ assignedTo: null });
    expect(un.status).toBe(200);
  });

  test('create validates input and the service must exist', async () => {
    const hd = h.authed(admin.token);
    expect((await h.api().post('/api/incidents').set(hd).send({ title: 'x' })).status).toBe(422);
    expect((await mk(admin, { severity: 'Urgent' })).status).toBe(422);
    expect((await mk(admin, { service: '64b7f0f0f0f0f0f0f0f0f0f0' })).status).toBe(400);
  });

  test('edit updates fields and records a timeline entry', async () => {
    const { body } = await mk(admin);
    const res = await h.api().patch(`/api/incidents/${body.data.id}`).set(h.authed(admin.token)).send({ severity: 'Low', title: 'Renamed incident' });
    expect(res.body.data.severity).toBe('Low');
    expect(res.body.data.timeline.at(-1).type).toBe('updated');
  });

  test('list: search, filters, sorting by severity, pagination', async () => {
    await mk(admin, { title: 'Low thing', severity: 'Low' });
    await mk(admin, { title: 'Critical thing', severity: 'Critical' });
    await mk(admin, { title: 'High thing', severity: 'High' });
    const hd = h.authed(viewer.token);
    const bySev = await h.api().get('/api/incidents?sort=severity&order=desc').set(hd);
    expect(bySev.body.data.map((i) => i.severity)).toEqual(['Critical', 'High', 'Low']);
    expect((await h.api().get('/api/incidents?q=critical').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/incidents?severity=High').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get(`/api/incidents?service=${svc._id}`).set(hd)).body.meta.total).toBe(3);
    expect((await h.api().get('/api/incidents?status=Resolved').set(hd)).body.data).toHaveLength(0);
    expect((await h.api().get('/api/incidents?limit=2&page=2').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/incidents?severity=Nope').set(hd)).status).toBe(422);
  });

  test('creating from an alert links the alert and is guarded against reuse', async () => {
    const alert = await Alert.create({ title: 'CPU high', severity: 'High', service: svc._id });
    const res = await mk(eng, { alert: String(alert._id) });
    expect(res.status).toBe(201);
    expect(String((await Alert.findById(alert._id)).incident)).toBe(res.body.data.id);
    expect((await mk(eng, { alert: String(alert._id) })).status).toBe(409);
  });

  test('NoSQL operator injection in payload is stripped', async () => {
    const res = await h.api().post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(422);
  });
});
