const User = require('../models/User');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, buildMeta } = require('../utils/pagination');
const escapeRegex = require('../utils/escapeRegex');
const activity = require('../services/activityService');
const { ROLES } = require('../config/constants');

async function otherActiveAdminExists(excludeId) {
  const count = await User.countDocuments({ role: ROLES.ADMIN, isActive: true, _id: { $ne: excludeId } });
  return count > 0;
}

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.isActive) filter.isActive = req.query.isActive === 'true';
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  ok(res, users, { meta: buildMeta(total, page, limit) });
});

// Minimal directory for assignment pickers (ADMIN + ENGINEER).
exports.assignable = asyncHandler(async (req, res) => {
  const users = await User.find({ isActive: true, role: { $in: [ROLES.ENGINEER, ROLES.ADMIN] } })
    .select('name email role')
    .sort({ name: 1 });
  ok(res, users);
});

exports.get = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  const [createdIncidents, assignedIncidents] = await Promise.all([
    Incident.countDocuments({ createdBy: user._id }),
    Incident.countDocuments({ assignedTo: user._id, status: { $ne: 'Resolved' } }),
  ]);
  ok(res, { ...user.toJSON(), stats: { createdIncidents, openAssignedIncidents: assignedIncidents } });
});

exports.update = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+tokenVersion');
  if (!user) throw ApiError.notFound('User not found');

  const { name, email, role, isActive } = req.body;
  const changes = [];

  const losingAdmin =
    user.role === ROLES.ADMIN && user.isActive &&
    ((role && role !== ROLES.ADMIN) || isActive === false);
  if (losingAdmin && !(await otherActiveAdminExists(user._id))) {
    throw ApiError.conflict('Cannot demote or deactivate the last active administrator');
  }
  if (String(user._id) === String(req.user._id) && (isActive === false || (role && role !== user.role))) {
    throw ApiError.badRequest('You cannot change your own role or deactivate your own account');
  }

  if (name !== undefined && name !== user.name) { changes.push(`name to "${name}"`); user.name = name; }
  if (email !== undefined && email !== user.email) {
    const clash = await User.findOne({ email, _id: { $ne: user._id } });
    if (clash) throw ApiError.conflict('Another account already uses this email');
    changes.push('email'); user.email = email;
  }
  let action = 'USER_UPDATED';
  if (role !== undefined && role !== user.role) {
    changes.push(`role ${user.role} → ${role}`); user.role = role; action = 'USER_ROLE_CHANGED';
  }
  if (isActive !== undefined && isActive !== user.isActive) {
    changes.push(isActive ? 'activated' : 'deactivated'); user.isActive = isActive;
    action = isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED';
  }
  if (changes.length === 0) return ok(res, user, { message: 'No changes' });

  if (role !== undefined || isActive === false) user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await activity.log({
    user: req.user, action, resourceType: 'User', resourceId: user._id,
    description: `${req.user.name} updated ${user.name}: ${changes.join(', ')}`,
  });
  ok(res, user, { message: 'User updated' });
});

exports.remove = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot delete your own account');
  if (user.role === ROLES.ADMIN && user.isActive && !(await otherActiveAdminExists(user._id))) {
    throw ApiError.conflict('Cannot delete the last active administrator');
  }
  const [created, assigned] = await Promise.all([
    Incident.countDocuments({ createdBy: user._id }),
    Incident.countDocuments({ assignedTo: user._id, status: { $ne: 'Resolved' } }),
  ]);
  if (created > 0 || assigned > 0) {
    throw ApiError.conflict('This user is referenced by incidents and cannot be deleted. Deactivate the account instead.');
  }
  await user.deleteOne();
  await activity.log({
    user: req.user, action: 'USER_DELETED', resourceType: 'User', resourceId: user._id,
    description: `${req.user.name} deleted user ${user.name} (${user.email})`,
  });
  ok(res, null, { message: 'User deleted' });
});
