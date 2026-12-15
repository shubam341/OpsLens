/**
 * Idempotent development seed. Safe to run repeatedly: records are upserted/looked up
 * by natural keys (email, service key, incident title, alert title).
 * Monitoring data is SIMULATED.
 */
const config = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const ActivityLog = require('../models/ActivityLog');
const MonitoringMetric = require('../models/MonitoringMetric');
const { simulate } = require('../services/monitoringService');

const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@opslens.dev';
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const userPassword = process.env.SEED_USER_PASSWORD;

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

async function upsertUser({ name, email, role, password }) {
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ name, email, role, password });
  return user;
}

async function seed() {
  if (config.isProd && (!adminPassword || !userPassword)) {
    throw new Error('Refusing to seed in production without SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD.');
  }
  const aPass = adminPassword || 'ChangeMe!Admin1';
  const uPass = userPassword || 'ChangeMe!User1';
  if (!adminPassword || !userPassword) console.warn('[seed] Using development-only default passwords. Change them before any shared use.');

  const admin = await upsertUser({ name: 'Ava Admin', email: adminEmail, role: 'ADMIN', password: aPass });
  const maya = await upsertUser({ name: 'Maya Chen', email: 'maya.chen@opslens.dev', role: 'ENGINEER', password: uPass });
  const raj = await upsertUser({ name: 'Raj Patel', email: 'raj.patel@opslens.dev', role: 'ENGINEER', password: uPass });
  const lena = await upsertUser({ name: 'Lena Fischer', email: 'lena.fischer@opslens.dev', role: 'ENGINEER', password: uPass });
  await upsertUser({ name: 'Victor Viewer', email: 'viewer@opslens.dev', role: 'VIEWER', password: uPass });

  const serviceDefs = [
    { key: 'user-service', name: 'User Service', category: 'API', team: 'Identity Platform', description: 'Profile, account and preference management APIs.', endpointUrl: 'https://user.internal.example.com/health', status: 'Operational' },
    { key: 'payment-service', name: 'Payment Service', category: 'API', team: 'Payments', description: 'Card processing, refunds and payout orchestration.', endpointUrl: 'https://payments.internal.example.com/health', status: 'Down' },
    { key: 'order-service', name: 'Order Service', category: 'API', team: 'Commerce', description: 'Order lifecycle, cart checkout and fulfilment events.', endpointUrl: 'https://orders.internal.example.com/health', status: 'Degraded' },
    { key: 'authentication-service', name: 'Authentication Service', category: 'Security', team: 'Identity Platform', description: 'Login, token issuance and session validation.', endpointUrl: 'https://auth.internal.example.com/health', status: 'Operational' },
    { key: 'notification-service', name: 'Notification Service', category: 'Messaging', team: 'Engagement', description: 'Email, SMS and push notification delivery pipeline.', endpointUrl: '', status: 'Operational' },
  ];
  const svc = {};
  for (const def of serviceDefs) {
    let s = await Service.findOne({ key: def.key });
    if (!s) s = await Service.create({ ...def, environment: 'Production', createdBy: admin._id });
    svc[def.key] = s;
  }

  const incidentDefs = [
    { title: 'Payment database connection pool exhausted', description: 'Payment API returning 500s. Logs show "too many connections" against the primary PostgreSQL instance since the 14:02 deploy.', service: 'payment-service', severity: 'Critical', status: 'Investigating', assignee: maya, hours: 3, notes: ['Connection count pinned at the 200 limit. Rolling back deploy 4.18.2 to confirm.', 'Rollback did not clear it; checking for leaked connections in the refund worker.'] },
    { title: 'Checkout latency above 2s for EU customers', description: 'P95 latency on order placement doubled for eu-west traffic after the CDN configuration change.', service: 'order-service', severity: 'High', status: 'Investigating', assignee: raj, hours: 8, notes: ['Latency correlates with cache misses on the pricing lookup.'] },
    { title: 'Intermittent 401s on token refresh', description: 'Roughly 2% of refresh requests fail with 401 despite valid tokens. Suspected clock skew between auth nodes.', service: 'authentication-service', severity: 'High', status: 'Open', assignee: null, hours: 5 },
    { title: 'Order confirmation emails delayed', description: 'Confirmation emails arriving 20-30 minutes late; queue depth rising on the notification worker.', service: 'notification-service', severity: 'Medium', status: 'Open', assignee: lena, hours: 12 },
    { title: 'Profile avatar uploads failing', description: 'Users report avatar upload returns a generic error. Object storage permissions suspected.', service: 'user-service', severity: 'Low', status: 'Open', assignee: null, hours: 30 },
    { title: 'Stale inventory counts in order summary', description: 'Order summary shows outdated stock after bulk import. Cache invalidation event not published.', service: 'order-service', severity: 'Medium', status: 'Resolved', assignee: raj, hours: 72, resolution: 'Added missing cache-invalidation event to the bulk import job and flushed affected keys. Verified counts match inventory.' },
    { title: 'Payout batch job timed out', description: 'Nightly payout batch exceeded the 30 minute job timeout and was killed.', service: 'payment-service', severity: 'High', status: 'Resolved', assignee: maya, hours: 120, resolution: 'Increased batch timeout to 90 minutes and split the batch by merchant region. Next two runs completed normally.' },
    { title: 'Password reset emails not sent', description: 'Reset requests succeed but emails never leave the notification service.', service: 'authentication-service', severity: 'Critical', status: 'Resolved', assignee: lena, hours: 200, resolution: 'Rotated an expired SMTP credential and added an alert for credential expiry.' },
    { title: 'User search returning duplicate results', description: 'Search index returns duplicate user entries after the latest reindex.', service: 'user-service', severity: 'Low', status: 'Resolved', assignee: maya, hours: 150, resolution: 'Rebuilt index with unique document ids; duplicates removed.' },
  ];

  const incidents = {};
  for (const def of incidentDefs) {
    let inc = await Incident.findOne({ title: def.title });
    if (!inc) {
      const created = hoursAgo(def.hours);
      inc = new Incident({
        title: def.title, description: def.description, service: svc[def.service]._id,
        severity: def.severity, status: 'Open', createdBy: admin._id,
        assignedTo: def.assignee ? def.assignee._id : null, createdAt: created,
        timeline: [{ type: 'created', actor: admin._id, message: `Incident created with ${def.severity} severity on ${svc[def.service].name}`, createdAt: created }],
      });
      if (def.assignee) inc.timeline.push({ type: 'assigned', actor: admin._id, message: `Assigned to ${def.assignee.name}`, createdAt: new Date(created.getTime() + 60000) });
      if (def.status !== 'Open') {
        inc.status = 'Investigating';
        inc.timeline.push({ type: 'status_changed', actor: (def.assignee || admin)._id, message: 'Status changed from Open to Investigating', createdAt: new Date(created.getTime() + 5 * 60000) });
      }
      (def.notes || []).forEach((content, i) => {
        const at = new Date(created.getTime() + (15 + i * 30) * 60000);
        inc.notes.push({ author: (def.assignee || admin)._id, content, createdAt: at });
        inc.timeline.push({ type: 'note_added', actor: (def.assignee || admin)._id, message: 'Added an investigation note', createdAt: at });
      });
      if (def.status === 'Resolved') {
        const at = new Date(created.getTime() + 6 * 3600 * 1000);
        inc.status = 'Resolved'; inc.resolutionNotes = def.resolution; inc.resolvedAt = at; inc.resolvedBy = (def.assignee || admin)._id;
        inc.timeline.push({ type: 'resolved', actor: (def.assignee || admin)._id, message: `Resolved: ${def.resolution}`, createdAt: at });
      }
      await inc.save();
      await Incident.updateOne({ _id: inc._id }, { $set: { createdAt: created } }, { timestamps: false });
    }
    incidents[def.title] = inc;
  }

  // Simulated monitoring history (only when a service has none yet).
  for (const s of Object.values(svc)) {
    const has = await MonitoringMetric.countDocuments({ service: s._id });
    if (has === 0) {
      const scenario = s.key === 'payment-service' ? 'stress' : 'normal';
      await simulate({ services: [s], scenario: 'normal', count: 96 });
      if (scenario === 'stress') await simulate({ services: [s], scenario: 'outage', count: 1 });
    }
  }

  const alertDefs = [
    { title: 'Critical database connection saturation on Payment Service', description: 'Active connections reached 100% of the pool limit (simulated).', severity: 'Critical', service: 'payment-service', metric: 'health', incident: 'Payment database connection pool exhausted', hours: 3 },
    { title: 'Elevated response time on Order Service', description: 'P95 response time above the 500 ms warning threshold (simulated).', severity: 'High', service: 'order-service', metric: 'responseTime', hours: 8 },
    { title: 'Elevated memory utilization on Notification Service', description: 'Memory at 82% for 15 minutes (simulated).', severity: 'Medium', service: 'notification-service', metric: 'memory', hours: 11 },
    { title: 'Token refresh error rate above baseline', description: '401 rate on /token/refresh exceeds 1.5% (simulated).', severity: 'High', service: 'authentication-service', metric: 'health', hours: 5 },
    { title: 'Avatar upload errors increasing on User Service', description: 'Upload endpoint error rate at 6% (simulated).', severity: 'Low', service: 'user-service', metric: 'health', hours: 28, acknowledged: true },
    { title: 'CPU spike on Payment Service', description: 'CPU hit 94% during the failed deploy window (simulated).', severity: 'Critical', service: 'payment-service', metric: 'cpu', hours: 3.2, acknowledged: true },
  ];
  for (const def of alertDefs) {
    const exists = await Alert.findOne({ title: def.title });
    if (!exists) {
      const alert = await Alert.create({
        title: def.title, description: def.description, severity: def.severity, service: svc[def.service]._id,
        metric: def.metric, source: 'SIMULATED_MONITORING', createdAt: hoursAgo(def.hours),
        incident: def.incident ? incidents[def.incident]._id : null,
        acknowledged: !!def.acknowledged, acknowledgedBy: def.acknowledged ? maya._id : null,
        acknowledgedAt: def.acknowledged ? hoursAgo(def.hours - 0.5) : null,
      });
      await Alert.updateOne({ _id: alert._id }, { $set: { createdAt: hoursAgo(def.hours) } }, { timestamps: false });
    }
  }

  // Activity log samples (only once).
  if ((await ActivityLog.countDocuments({ 'metadata.seed': true })) === 0) {
    const entries = [
      [admin, 'SERVICE_CREATED', 'Service', svc['payment-service'], 'Ava Admin created service Payment Service', 200],
      [admin, 'SERVICE_CREATED', 'Service', svc['order-service'], 'Ava Admin created service Order Service', 199],
      [admin, 'INCIDENT_CREATED', 'Incident', incidents['Payment database connection pool exhausted'], 'Ava Admin created a Critical incident on Payment Service', 3],
      [maya, 'INCIDENT_STATUS_CHANGED', 'Incident', incidents['Payment database connection pool exhausted'], 'Maya Chen moved the payment incident from Open to Investigating', 2.9],
      [maya, 'INCIDENT_NOTE_ADDED', 'Incident', incidents['Payment database connection pool exhausted'], 'Maya Chen added an investigation note to the payment incident', 2.5],
      [raj, 'INCIDENT_RESOLVED', 'Incident', incidents['Stale inventory counts in order summary'], 'Raj Patel resolved the stale inventory incident', 66],
      [maya, 'ALERT_ACKNOWLEDGED', 'Alert', null, 'Maya Chen acknowledged a CPU alert on Payment Service', 2.7],
      [lena, 'USER_LOGIN', 'Auth', lena, 'Lena Fischer logged in', 1],
    ];
    for (const [user, action, resourceType, ref, description, hrs] of entries) {
      const log = await ActivityLog.create({ user: user._id, action, resourceType, resourceId: ref ? String(ref._id) : '', description, metadata: { seed: true } });
      await ActivityLog.updateOne({ _id: log._id }, { $set: { createdAt: hoursAgo(hrs) } }, { timestamps: false });
    }
  }

  const counts = {
    users: await User.countDocuments(), services: await Service.countDocuments(),
    incidents: await Incident.countDocuments(), alerts: await Alert.countDocuments(),
    metrics: await MonitoringMetric.countDocuments(), activityLogs: await ActivityLog.countDocuments(),
  };
  console.log('[seed] done:', counts);
  return counts;
}

if (require.main === module) {
  connectDB()
    .then(seed)
    .then(() => disconnectDB())
    .catch(async (err) => { console.error('[seed] failed:', err.message); await disconnectDB(); process.exit(1); });
}

module.exports = seed;
