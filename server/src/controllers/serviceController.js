const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const MonitoringMetric = require('../models/MonitoringMetric');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, buildMeta } = require('../utils/pagination');
const escapeRegex = require('../utils/escapeRegex');
const activity = require('../services/activityService');

const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const UNRESOLVED = { $in: ['Open', 'Investigating'] };

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  ['status', 'environment', 'category'].forEach((k) => { if (req.query[k]) filter[k] = req.query[k]; });
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { key: rx }, { team: rx }, { description: rx }];
  }
  const sortField = ['name', 'createdAt', 'status'].includes(req.query.sort) ? req.query.sort : 'name';
  const sortDir = req.query.order === 'desc' ? -1 : 1;

  const [services, total] = await Promise.all([
    Service.find(filter).sort({ [sortField]: sortDir, _id: 1 }).skip(skip).limit(limit).lean({ virtuals: false }),
    Service.countDocuments(filter),
  ]);

  const counts = await Incident.aggregate([
    { $match: { service: { $in: services.map((s) => s._id) }, status: UNRESOLVED } },
    { $group: { _id: '$service', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  const data = services.map((s) => ({
    ...s, id: String(s._id), _id: undefined, __v: undefined, unresolvedIncidents: countMap[String(s._id)] || 0,
  }));
  ok(res, data, { meta: buildMeta(total, page, limit) });
});

// Lightweight list for dropdowns.
exports.options = asyncHandler(async (req, res) => {
  const services = await Service.find().select('name key status environment').sort({ name: 1 });
  ok(res, services);
});

exports.get = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).populate('createdBy', 'name email');
  if (!service) throw ApiError.notFound('Service not found');

  const [incidents, latest, grouped] = await Promise.all([
    Incident.find({ service: service._id })
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 }).limit(50),
    MonitoringMetric.findOne({ service: service._id }).sort({ timestamp: -1 }),
    Incident.aggregate([{ $match: { service: service._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(grouped.map((g) => [g._id, g.count]));
  ok(res, {
    ...service.toJSON(),
    incidents,
    latestMetric: latest,
    health: {
      status: service.status,
      monitoringHealth: latest ? latest.health : null,
      simulated: true,
      openIncidents: byStatus.Open || 0,
      investigatingIncidents: byStatus.Investigating || 0,
      resolvedIncidents: byStatus.Resolved || 0,
    },
  });
});

exports.create = asyncHandler(async (req, res) => {
  const body = { ...req.body };
  body.key = body.key || slugify(body.name);
  if (!body.key) throw ApiError.badRequest('Could not derive an identifier from the name; please provide one');
  const service = await Service.create({ ...body, createdBy: req.user._id });
  await activity.log({
    user: req.user, action: 'SERVICE_CREATED', resourceType: 'Service', resourceId: service._id,
    description: `${req.user.name} created service ${service.name}`,
  });
  created(res, service, { message: 'Service created' });
});

exports.update = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw ApiError.notFound('Service not found');

  const allowed = ['name', 'key', 'description', 'category', 'environment', 'team', 'endpointUrl', 'status'];
  const before = { status: service.status };
  allowed.forEach((k) => { if (req.body[k] !== undefined) service[k] = req.body[k]; });
  if (req.body.thresholds) {
    ['cpu', 'memory', 'responseTime'].forEach((m) => {
      const t = req.body.thresholds[m];
      if (!t) return;
      if (t.warning != null) service.thresholds[m].warning = t.warning;
      if (t.critical != null) service.thresholds[m].critical = t.critical;
      if (service.thresholds[m].warning >= service.thresholds[m].critical) {
        throw ApiError.badRequest(`${m} warning threshold must be lower than the critical threshold`);
      }
    });
    service.markModified('thresholds');
  }
  await service.save();

  const statusNote = before.status !== service.status ? ` (status ${before.status} → ${service.status})` : '';
  await activity.log({
    user: req.user, action: 'SERVICE_UPDATED', resourceType: 'Service', resourceId: service._id,
    description: `${req.user.name} updated service ${service.name}${statusNote}`,
  });
  ok(res, service, { message: 'Service updated' });
});

exports.remove = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw ApiError.notFound('Service not found');

  const unresolved = await Incident.countDocuments({ service: service._id, status: UNRESOLVED });
  if (unresolved > 0) {
    throw ApiError.conflict(`Cannot delete ${service.name}: it has ${unresolved} unresolved incident${unresolved === 1 ? '' : 's'}. Resolve them first.`);
  }
  // Cascade: resolved incident history, alerts and simulated metrics belonging to this service.
  const [inc, alr, met] = await Promise.all([
    Incident.deleteMany({ service: service._id }),
    Alert.deleteMany({ service: service._id }),
    MonitoringMetric.deleteMany({ service: service._id }),
  ]);
  await service.deleteOne();
  await activity.log({
    user: req.user, action: 'SERVICE_DELETED', resourceType: 'Service', resourceId: service._id,
    description: `${req.user.name} deleted service ${service.name} (removed ${inc.deletedCount} resolved incidents, ${alr.deletedCount} alerts, ${met.deletedCount} metrics)`,
  });
  ok(res, null, { message: 'Service deleted' });
});
