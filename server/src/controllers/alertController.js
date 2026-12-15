const Alert = require('../models/Alert');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, buildMeta } = require('../utils/pagination');
const escapeRegex = require('../utils/escapeRegex');
const activity = require('../services/activityService');

const POP = [
  { path: 'service', select: 'name key status environment' },
  { path: 'incident', select: 'incidentId title status severity' },
  { path: 'acknowledgedBy', select: 'name email' },
];

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.severity) filter.severity = req.query.severity;
  if (req.query.service) filter.service = req.query.service;
  if (req.query.acknowledged) filter.acknowledged = req.query.acknowledged === 'true';
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { alertId: rx }];
  }
  const [alerts, total, unacknowledged] = await Promise.all([
    Alert.find(filter).populate(POP).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Alert.countDocuments(filter),
    Alert.countDocuments({ acknowledged: false }),
  ]);
  ok(res, alerts, { meta: { ...buildMeta(total, page, limit), unacknowledged } });
});

exports.unreadCount = asyncHandler(async (req, res) => {
  ok(res, { unacknowledged: await Alert.countDocuments({ acknowledged: false }) });
});

exports.get = asyncHandler(async (req, res) => {
  const alert = await Alert.findById(req.params.id).populate(POP);
  if (!alert) throw ApiError.notFound('Alert not found');
  ok(res, alert);
});

exports.acknowledge = asyncHandler(async (req, res) => {
  const alert = await Alert.findById(req.params.id);
  if (!alert) throw ApiError.notFound('Alert not found');
  if (alert.acknowledged) throw ApiError.conflict('Alert has already been acknowledged');
  alert.acknowledged = true;
  alert.acknowledgedBy = req.user._id;
  alert.acknowledgedAt = new Date();
  await alert.save();
  await activity.log({
    user: req.user, action: 'ALERT_ACKNOWLEDGED', resourceType: 'Alert', resourceId: alert._id,
    description: `${req.user.name} acknowledged ${alert.alertId}: ${alert.title}`,
  });
  ok(res, await Alert.findById(alert._id).populate(POP), { message: 'Alert acknowledged' });
});

exports.linkIncident = asyncHandler(async (req, res) => {
  const alert = await Alert.findById(req.params.id);
  if (!alert) throw ApiError.notFound('Alert not found');
  const { incidentId } = req.body;

  if (incidentId === null) {
    alert.incident = null;
    await alert.save();
    await activity.log({
      user: req.user, action: 'ALERT_UNLINKED', resourceType: 'Alert', resourceId: alert._id,
      description: `${req.user.name} unlinked ${alert.alertId} from its incident`,
    });
    return ok(res, await Alert.findById(alert._id).populate(POP), { message: 'Incident unlinked' });
  }

  const incident = await Incident.findById(incidentId);
  if (!incident) throw ApiError.badRequest('Incident does not exist');
  if (String(incident.service) !== String(alert.service)) {
    throw ApiError.badRequest('An alert can only be linked to an incident on the same service');
  }
  alert.incident = incident._id;
  await alert.save();
  incident.timeline.push({ type: 'alert_linked', actor: req.user._id, message: `Linked alert ${alert.alertId}` });
  await incident.save();
  await activity.log({
    user: req.user, action: 'ALERT_LINKED', resourceType: 'Alert', resourceId: alert._id,
    description: `${req.user.name} linked ${alert.alertId} to ${incident.incidentId}`,
  });
  ok(res, await Alert.findById(alert._id).populate(POP), { message: 'Alert linked to incident' });
});
