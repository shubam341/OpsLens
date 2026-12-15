const h = require('./helpers');
const Alert = require('../models/Alert');
const Incident = require('../models/Incident');
const MonitoringMetric = require('../models/MonitoringMetric');
const { evaluateHealth } = require('../services/monitoringService');

let admin; let eng; let viewer; let svc;
beforeAll(h.setup);
afterAll(h.teardown);
beforeEach(async () => {
  await h.clear();
  admin = await h.makeUser('ADMIN'); eng = await h.makeUser('ENGINEER'); viewer = await h.makeUser('VIEWER');
  svc = await h.makeService({ name: 'Order Service', key: 'order-service' });
});

describe('Alerts', () => {
  test('list, filter, detail and acknowledge', async () => {
    const a1 = await Alert.create({ title: 'CPU critical', severity: 'Critical', service: svc._id });
    await Alert.create({ title: 'Memory warn', severity: 'Medium', service: svc._id });
    const hd = h.authed(viewer.token);
    const list = await h.api().get('/api/alerts').set(hd);
    expect(list.body.meta.unacknowledged).toBe(2);
    expect((await h.api().get('/api/alerts?severity=Critical').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/alerts?q=memory').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get(`/api/alerts/${a1._id}`).set(hd)).body.data.alertId).toMatch(/^ALT-/);
    expect((await h.api().patch(`/api/alerts/${a1._id}/acknowledge`).set(hd)).status).toBe(403);

    const ack = await h.api().patch(`/api/alerts/${a1._id}/acknowledge`).set(h.authed(eng.token));
    expect(ack.status).toBe(200);
    expect(ack.body.data.acknowledged).toBe(true);
    expect(ack.body.data.acknowledgedBy.name).toBe(eng.user.name);
    expect((await h.api().patch(`/api/alerts/${a1._id}/acknowledge`).set(h.authed(eng.token))).status).toBe(409);
    expect((await h.api().get('/api/alerts?acknowledged=false').set(hd)).body.data).toHaveLength(1);
    expect((await h.api().get('/api/alerts/unread-count').set(hd)).body.data.unacknowledged).toBe(1);
  });

  test('link alert to an incident on the same service only', async () => {
    const alert = await Alert.create({ title: 'Latency', severity: 'High', service: svc._id });
    const other = await h.makeService();
    const inc = await Incident.create({ title: 'Slow orders', description: 'orders slow', service: svc._id, severity: 'High', createdBy: admin.user._id });
    const wrong = await Incident.create({ title: 'Other', description: 'other svc', service: other._id, severity: 'Low', createdBy: admin.user._id });
    const hd = h.authed(eng.token);
    expect((await h.api().patch(`/api/alerts/${alert._id}/link-incident`).set(hd).send({ incidentId: String(wrong._id) })).status).toBe(400);
    const ok = await h.api().patch(`/api/alerts/${alert._id}/link-incident`).set(hd).send({ incidentId: String(inc._id) });
    expect(ok.status).toBe(200);
    expect(ok.body.data.incident.incidentId).toBe(inc.incidentId);
    expect((await h.api().patch(`/api/alerts/${alert._id}/link-incident`).set(hd).send({ incidentId: null })).body.data.incident).toBeNull();
  });
});

describe('Simulated monitoring', () => {
  test('health evaluation honours thresholds', () => {
    const t = { cpu: { warning: 70, critical: 90 }, memory: { warning: 75, critical: 90 }, responseTime: { warning: 500, critical: 1000 } };
    expect(evaluateHealth({ cpu: 30, memory: 40, responseTime: 100 }, t)).toBe('healthy');
    expect(evaluateHealth({ cpu: 75, memory: 40, responseTime: 100 }, t)).toBe('warning');
    expect(evaluateHealth({ cpu: 30, memory: 95, responseTime: 100 }, t)).toBe('critical');
  });

  test('simulate is permission-gated, labelled simulated, and writes bounded data', async () => {
    expect((await h.api().post('/api/monitoring/simulate').set(h.authed(viewer.token)).send({})).status).toBe(403);
    expect((await h.api().post('/api/monitoring/simulate').set(h.authed(eng.token)).send({ count: 500 })).status).toBe(422);
    const res = await h.api().post('/api/monitoring/simulate').set(h.authed(eng.token)).send({ scenario: 'normal', count: 6 });
    expect(res.status).toBe(201);
    expect(res.body.data.simulated).toBe(true);
    expect(res.body.data.metricsCreated).toBe(6);
    const docs = await MonitoringMetric.find({});
    expect(docs).toHaveLength(6);
    expect(docs.every((d) => d.simulated)).toBe(true);
  });

  test('outage scenario raises de-duplicated alerts and can update service status', async () => {
    const run = () => h.api().post('/api/monitoring/simulate').set(h.authed(admin.token))
      .send({ serviceId: String(svc._id), scenario: 'outage', updateServiceStatus: true });
    const first = await run();
    expect(first.body.data.alertsCreated).toBeGreaterThan(0);
    const count = await Alert.countDocuments();
    await run();
    expect(await Alert.countDocuments()).toBe(count); // duplicates suppressed until acknowledged
    expect((await require('../models/Service').findById(svc._id)).status).toBe('Down');
  });

  test('overview and service detail return history with the simulated notice', async () => {
    await h.api().post('/api/monitoring/simulate').set(h.authed(admin.token)).send({ scenario: 'normal', count: 12 });
    const hd = h.authed(viewer.token);
    const ov = await h.api().get('/api/monitoring/metrics?hours=24').set(hd);
    expect(ov.status).toBe(200);
    expect(ov.body.data.simulated).toBe(true);
    expect(ov.body.data.services[0].latest.cpu).toBeDefined();
    expect(ov.body.data.series.length).toBeGreaterThan(0);
    const det = await h.api().get(`/api/monitoring/services/${svc._id}`).set(hd);
    expect(det.body.data.history).toHaveLength(12);
    expect(det.body.data.stats.samples).toBe(12);
    expect((await h.api().get('/api/monitoring/services/64b7f0f0f0f0f0f0f0f0f0f0').set(hd)).status).toBe(404);
  });
});
