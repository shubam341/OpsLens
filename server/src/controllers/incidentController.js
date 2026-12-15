const Incident = require('../models/Incident');
const Service = require('../models/Service');
const User = require('../models/User');
const Alert = require('../models/Alert');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, buildMeta } = require('../utils/pagination');
const escapeRegex = require('../utils/escapeRegex');
const activity = require('../services/activityService');
const { ROLES, STATUS_TRANSITIONS } = require('../config/constants');

const POP = [
  { path: 'service', select: 'name key status environment' },
  { path: 'assignedTo', select: 'name email role' },
  { path: 'createdBy', select: 'name email role' },
  { path: 'resolvedBy', select: 'name email' },
  { path: 'notes.author', select: 'name email role' },
  { path: 'timeline.actor', select: 'name email role' },
];

const same = (a, b) => a && b && String(a._id || a) === String(b._id || b);

// ADMIN: everything. ENGINEER: incidents assigned to or created by them. VIEWER: none.
const canManage = (user, incident) =>
  user.role === ROLES.ADMIN ||
  (user.role === ROLES.ENGINEER && (same(incident.assignedTo, user._id) || same(incident.createdBy, user._id)));

const permissionsFor = (user, incident) => ({
  canEdit: canManage(user, incident),
  canAssign: canManage(user, incident),
  canChangeStatus: canManage(user, incident),
  canAddNotes: canManage(user, incident),
  canDelete: user.role === ROLES.ADMIN,
});

const assertManage = (user, incident) => {
  if (!canManage(user, incident)) {
    throw ApiError.forbidden('Only an administrator, the assigned engineer or the incident creator can modify this incident');
  }
};

const present = (user, incident) => ({ ...incident.toJSON(), permissions: permissionsFor(user, incident) });

async function load(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw ApiError.notFound('Incident not found');
  return incident;
}
const reload = (id) => Incident.findById(id).populate(POP);

async function assertAssignee(userId) {
  const assignee = await User.findById(userId);
  if (!assignee || !assignee.isActive) throw ApiError.badRequest('Assignee does not exist or is deactivated');
  if (![ROLES.ENGINEER, ROLES.ADMIN].includes(assignee.role)) {
    throw ApiError.badRequest('Incidents can only be assigned to engineers or administrators');
  }
  return assignee;
}

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  ['status', 'severity', 'service'].forEach((k) => { if (req.query[k]) filter[k] = req.query[k]; });
  if (req.query.assignedTo === 'me') filter.assignedTo = req.user._id;
  else if (req.query.assignedTo === 'unassigned') filter.assignedTo = null;
  else if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { incidentId: rx }];
  }
  const dir = req.query.order === 'asc' ? 1 : -1;
  let sort;
  if (req.query.sort === 'severity') sort = { severityRank: dir, createdAt: -1 };
  else if (req.query.sort === 'updatedAt') sort = { updatedAt: dir };
  else sort = { createdAt: dir };

  const [incidents, total] = await Promise.all([
    Incident.find(filter).select('-notes -timeline').populate(POP.slice(0, 3)).sort(sort).skip(skip).limit(limit),
    Incident.countDocuments(filter),
  ]);
  ok(res, incidents, { meta: buildMeta(total, page, limit) });
});

exports.get = asyncHandler(async (req, res) => {
  const incident = await reload(req.params.id);
  if (!incident) throw ApiError.notFound('Incident not found');
  const linkedAlerts = await Alert.find({ incident: incident._id }).select('alertId title severity acknowledged createdAt');
  ok(res, { ...present(req.user, incident), linkedAlerts });
});

exports.create = asyncHandler(async (req, res) => {
  const { title, description, service, severity, assignedTo, alert } = req.body;
  const svc = await Service.findById(service);
  if (!svc) throw ApiError.badRequest('Affected service does not exist');
  let assignee = null;
  if (assignedTo) assignee = await assertAssignee(assignedTo);

  let linkedAlert = null;
  if (alert) {
    linkedAlert = await Alert.findById(alert);
    if (!linkedAlert) throw ApiError.badRequest('Referenced alert does not exist');
    if (linkedAlert.incident) throw ApiError.conflict('This alert is already linked to an incident');
  }

  const incident = new Incident({
    title, description, service: svc._id, severity, createdBy: req.user._id,
    assignedTo: assignee ? assignee._id : null,
    timeline: [{ type: 'created', actor: req.user._id, message: `Incident created with ${severity} severity on ${svc.name}` }],
  });
  if (assignee) incident.timeline.push({ type: 'assigned', actor: req.user._id, message: `Assigned to ${assignee.name}` });
  if (linkedAlert) incident.timeline.push({ type: 'alert_linked', actor: req.user._id, message: `Linked alert ${linkedAlert.alertId}` });
  await incident.save();

  if (linkedAlert) { linkedAlert.incident = incident._id; await linkedAlert.save(); }

  await activity.log({
    user: req.user, action: 'INCIDENT_CREATED', resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} created ${incident.incidentId} (${severity}) on ${svc.name}: ${title}`,
  });
  if (assignee) {
    await activity.log({
      user: req.user, action: 'INCIDENT_ASSIGNED', resourceType: 'Incident', resourceId: incident._id,
      description: `${req.user.name} assigned ${incident.incidentId} to ${assignee.name}`,
    });
  }
  created(res, present(req.user, await reload(incident._id)), { message: 'Incident created' });
});

exports.update = asyncHandler(async (req, res) => {
  const incident = await load(req.params.id);
  assertManage(req.user, incident);

  const changed = [];
  ['title', 'description', 'severity'].forEach((k) => {
    if (req.body[k] !== undefined && req.body[k] !== incident[k]) { changed.push(k); incident[k] = req.body[k]; }
  });
  if (req.body.service && String(req.body.service) !== String(incident.service)) {
    const svc = await Service.findById(req.body.service);
    if (!svc) throw ApiError.badRequest('Affected service does not exist');
    incident.service = svc._id; changed.push('service');
  }
  if (changed.length === 0) return ok(res, present(req.user, await reload(incident._id)), { message: 'No changes' });

  incident.timeline.push({ type: 'updated', actor: req.user._id, message: `Updated ${changed.join(', ')}` });
  await incident.save();
  await activity.log({
    user: req.user, action: 'INCIDENT_UPDATED', resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} updated ${incident.incidentId} (${changed.join(', ')})`,
  });
  ok(res, present(req.user, await reload(incident._id)), { message: 'Incident updated' });
});

exports.assign = asyncHandler(async (req, res) => {
  const incident = await load(req.params.id);
  assertManage(req.user, incident);
  const { assignedTo } = req.body;

  let assignee = null;
  if (assignedTo) assignee = await assertAssignee(assignedTo);
  if (same(incident.assignedTo, assignee && assignee._id) || (!incident.assignedTo && !assignee)) {
    return ok(res, present(req.user, await reload(incident._id)), { message: 'No changes' });
  }

  incident.assignedTo = assignee ? assignee._id : null;
  const message = assignee ? `Assigned to ${assignee.name}` : 'Unassigned';
  incident.timeline.push({ type: 'assigned', actor: req.user._id, message });
  await incident.save();
  await activity.log({
    user: req.user, action: 'INCIDENT_ASSIGNED', resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} ${assignee ? `assigned ${incident.incidentId} to ${assignee.name}` : `unassigned ${incident.incidentId}`}`,
  });
  ok(res, present(req.user, await reload(incident._id)), { message });
});

exports.changeStatus = asyncHandler(async (req, res) => {
  const incident = await load(req.params.id);
  assertManage(req.user, incident);
  const { status, resolutionNotes } = req.body;
  const from = incident.status;

  if (status === from) throw ApiError.badRequest(`Incident is already ${from}`);
  if (!STATUS_TRANSITIONS[from].includes(status)) {
    throw ApiError.badRequest(`Invalid status transition: ${from} → ${status}. Allowed: ${STATUS_TRANSITIONS[from].join(', ')}`);
  }

  let type = 'status_changed';
  let action = 'INCIDENT_STATUS_CHANGED';
  let message = `Status changed from ${from} to ${status}`;

  if (status === 'Resolved') {
    const notes = (resolutionNotes || '').trim();
    if (notes.length < 5) throw ApiError.badRequest('Resolution notes (at least 5 characters) are required to resolve an incident');
    incident.resolutionNotes = notes;
    incident.resolvedAt = new Date();
    incident.resolvedBy = req.user._id;
    type = 'resolved'; action = 'INCIDENT_RESOLVED';
    message = `Resolved: ${notes}`;
  } else if (from === 'Resolved') {
    incident.resolvedAt = null;
    incident.resolvedBy = null;
    type = 'reopened'; action = 'INCIDENT_REOPENED';
    message = 'Incident reopened for further investigation';
  }

  incident.status = status;
  incident.timeline.push({ type, actor: req.user._id, message });
  await incident.save();
  await activity.log({
    user: req.user, action, resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} changed ${incident.incidentId} from ${from} to ${status}`,
  });
  ok(res, present(req.user, await reload(incident._id)), { message: `Incident ${status.toLowerCase()}` });
});

exports.addNote = asyncHandler(async (req, res) => {
  const incident = await load(req.params.id);
  assertManage(req.user, incident);
  incident.notes.push({ author: req.user._id, content: req.body.content });
  incident.timeline.push({ type: 'note_added', actor: req.user._id, message: 'Added an investigation note' });
  await incident.save();
  await activity.log({
    user: req.user, action: 'INCIDENT_NOTE_ADDED', resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} added an investigation note to ${incident.incidentId}`,
  });
  created(res, present(req.user, await reload(incident._id)), { message: 'Note added' });
});

exports.remove = asyncHandler(async (req, res) => {
  const incident = await load(req.params.id);
  await Alert.updateMany({ incident: incident._id }, { $set: { incident: null } });
  await incident.deleteOne();
  await activity.log({
    user: req.user, action: 'INCIDENT_DELETED', resourceType: 'Incident', resourceId: incident._id,
    description: `${req.user.name} deleted ${incident.incidentId}: ${incident.title}`,
  });
  ok(res, null, { message: 'Incident deleted' });
});
