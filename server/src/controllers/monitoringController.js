const MonitoringMetric = require('../models/MonitoringMetric');
const Service = require('../models/Service');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const activity = require('../services/activityService');
const { simulate } = require('../services/monitoringService');

const SIM_NOTE = 'All monitoring data is SIMULATED. No real infrastructure is connected.';

const bucketMs = (hours) => (hours <= 6 ? 10 : hours <= 24 ? 60 : 180) * 60 * 1000;

const avgSeries = (match, ms) =>
  MonitoringMetric.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $subtract: [{ $toLong: '$timestamp' }, { $mod: [{ $toLong: '$timestamp' }, ms] }] },
        cpu: { $avg: '$cpu' }, memory: { $avg: '$memory' }, responseTime: { $avg: '$responseTime' }, uptime: { $avg: '$uptime' },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0, timestamp: { $toDate: '$_id' },
        cpu: { $round: ['$cpu', 1] }, memory: { $round: ['$memory', 1] },
        responseTime: { $round: ['$responseTime', 0] }, uptime: { $round: ['$uptime', 2] },
      },
    },
  ]);

exports.overview = asyncHandler(async (req, res) => {
  const hours = parseInt(req.query.hours, 10) || 24;
  const since = new Date(Date.now() - hours * 3600 * 1000);

  const [services, latest, averages, series] = await Promise.all([
    Service.find().sort({ name: 1 }),
    MonitoringMetric.aggregate([
      { $sort: { timestamp: -1 } },
      { $group: { _id: '$service', doc: { $first: '$$ROOT' } } },
    ]),
    MonitoringMetric.aggregate([
      { $match: { timestamp: { $gte: since } } },
      { $group: { _id: '$service', cpu: { $avg: '$cpu' }, memory: { $avg: '$memory' }, responseTime: { $avg: '$responseTime' }, uptime: { $avg: '$uptime' }, samples: { $sum: 1 } } },
    ]),
    avgSeries({ timestamp: { $gte: since } }, bucketMs(hours)),
  ]);
  const latestMap = Object.fromEntries(latest.map((l) => [String(l._id), l.doc]));
  const avgMap = Object.fromEntries(averages.map((a) => [String(a._id), a]));
  const r = (n, d = 1) => (n == null ? null : Number(n.toFixed(d)));

  ok(res, {
    simulated: true,
    notice: SIM_NOTE,
    hours,
    services: services.map((s) => {
      const l = latestMap[String(s._id)];
      const a = avgMap[String(s._id)];
      return {
        service: { id: String(s._id), name: s.name, key: s.key, status: s.status, environment: s.environment, thresholds: s.thresholds },
        latest: l ? { cpu: l.cpu, memory: l.memory, responseTime: l.responseTime, uptime: l.uptime, health: l.health, timestamp: l.timestamp } : null,
        average: a ? { cpu: r(a.cpu), memory: r(a.memory), responseTime: r(a.responseTime, 0), uptime: r(a.uptime, 2), samples: a.samples } : null,
      };
    }),
    series,
  });
});

exports.serviceDetail = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.serviceId);
  if (!service) throw ApiError.notFound('Service not found');
  const hours = parseInt(req.query.hours, 10) || 24;
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const history = await MonitoringMetric.find({ service: service._id, timestamp: { $gte: since } })
    .sort({ timestamp: 1 }).limit(1000);
  const latest = history[history.length - 1] || (await MonitoringMetric.findOne({ service: service._id }).sort({ timestamp: -1 }));
  const n = history.length;
  const avg = (k) => (n ? Number((history.reduce((s, h) => s + h[k], 0) / n).toFixed(k === 'uptime' ? 2 : 1)) : null);
  ok(res, {
    simulated: true,
    notice: SIM_NOTE,
    hours,
    service,
    latest,
    stats: { samples: n, cpu: avg('cpu'), memory: avg('memory'), responseTime: avg('responseTime'), uptime: avg('uptime') },
    history,
  });
});

exports.simulate = asyncHandler(async (req, res) => {
  const { serviceId, scenario = 'mixed', count = 1, updateServiceStatus = false } = req.body;
  const services = serviceId ? await Service.find({ _id: serviceId }) : await Service.find();
  if (serviceId && services.length === 0) throw ApiError.notFound('Service not found');
  if (services.length === 0) throw ApiError.badRequest('There are no services to simulate. Create a service first.');

  const result = await simulate({ services, scenario, count, updateServiceStatus });
  await activity.log({
    user: req.user, action: 'MONITORING_SIMULATED', resourceType: 'Monitoring', resourceId: serviceId || '',
    description: `${req.user.name} ran a simulated "${scenario}" monitoring pass (${result.metricsCreated} readings, ${result.alertsCreated} alerts)`,
  });
  ok(res, { ...result, notice: SIM_NOTE }, { message: 'Simulation complete' }, 201);
});

