const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const ActivityLog = require('../models/ActivityLog');
const MonitoringMetric = require('../models/MonitoringMetric');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { SEVERITIES, INCIDENT_STATUS, SERVICE_STATUS } = require('../config/constants');

const dayKey = (d) => d.toISOString().slice(0, 10);

exports.summary = asyncHandler(async (req, res) => {
  const [svc, inc, unack, recentIncidents, recentAlerts, recentActivity] = await Promise.all([
    Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Alert.countDocuments({ acknowledged: false }),
    Incident.find().select('-notes -timeline').populate('service', 'name key').populate('assignedTo', 'name')
      .sort({ createdAt: -1 }).limit(5),
    Alert.find().populate('service', 'name key').sort({ createdAt: -1 }).limit(5),
    ActivityLog.find().populate('user', 'name role').sort({ createdAt: -1 }).limit(8),
  ]);
  const s = Object.fromEntries(svc.map((x) => [x._id, x.count]));
  const i = Object.fromEntries(inc.map((x) => [x._id, x.count]));
  const criticalIncidents = await Incident.countDocuments({ severity: 'Critical', status: { $ne: 'Resolved' } });

  ok(res, {
    services: {
      total: svc.reduce((a, x) => a + x.count, 0),
      operational: s.Operational || 0, degraded: s.Degraded || 0, down: s.Down || 0,
    },
    incidents: {
      total: inc.reduce((a, x) => a + x.count, 0),
      open: i.Open || 0, investigating: i.Investigating || 0, resolved: i.Resolved || 0,
      critical: criticalIncidents,
    },
    alerts: { unacknowledged: unack },
    recentIncidents, recentAlerts, recentActivity,
    monitoringSimulated: true,
  });
});

exports.analytics = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));
  const metricsSince = new Date(Date.now() - 24 * 3600 * 1000);
  const hourMs = 3600 * 1000;

  const [bySeverity, byStatus, created, resolved, serviceHealth, metricTrend] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { resolvedAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } }, count: { $sum: 1 } } },
    ]),
    Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    MonitoringMetric.aggregate([
      { $match: { timestamp: { $gte: metricsSince } } },
      {
        $group: {
          _id: { $subtract: [{ $toLong: '$timestamp' }, { $mod: [{ $toLong: '$timestamp' }, hourMs] }] },
          cpu: { $avg: '$cpu' }, memory: { $avg: '$memory' }, responseTime: { $avg: '$responseTime' },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, timestamp: { $toDate: '$_id' }, cpu: { $round: ['$cpu', 1] }, memory: { $round: ['$memory', 1] }, responseTime: { $round: ['$responseTime', 0] } } },
    ]),
  ]);

  const toMap = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.count]));
  const sev = toMap(bySeverity); const st = toMap(byStatus); const sh = toMap(serviceHealth);
  const cMap = toMap(created); const rMap = toMap(resolved);

  const trend = [];
  for (let d = 0; d < days; d += 1) {
    const date = new Date(since); date.setUTCDate(since.getUTCDate() + d);
    const k = dayKey(date);
    trend.push({ date: k, created: cMap[k] || 0, resolved: rMap[k] || 0 });
  }

  ok(res, {
    days,
    incidentsBySeverity: SEVERITIES.map((name) => ({ name, value: sev[name] || 0 })),
    incidentsByStatus: INCIDENT_STATUS.map((name) => ({ name, value: st[name] || 0 })),
    incidentTrend: trend,
    serviceHealth: SERVICE_STATUS.map((name) => ({ name, value: sh[name] || 0 })),
    metricTrends: metricTrend,
    monitoringSimulated: true,
  });
});
