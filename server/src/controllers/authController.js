const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { signToken } = require('../utils/token');
const activity = require('../services/activityService');
const { ROLES } = require('../config/constants');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  // Public registration ALWAYS yields a VIEWER; any `role` in the payload is ignored.
  const existing = await User.findOne({ email });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password, role: ROLES.VIEWER });
  await activity.log({
    user, action: 'USER_REGISTERED', resourceType: 'User', resourceId: user._id,
    description: `${user.name} registered a new account`,
  });
  created(res, { user, token: signToken(user) }, { message: 'Account created' });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  if (!user || !(await user.comparePassword(password))) throw new ApiError(401, 'Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact an administrator.');

  user.lastLoginAt = new Date();
  await user.save();
  await activity.log({
    user, action: 'USER_LOGIN', resourceType: 'Auth', resourceId: user._id,
    description: `${user.name} logged in`,
  });
  ok(res, { user, token: signToken(user) }, { message: 'Logged in' });
});

exports.me = asyncHandler(async (req, res) => ok(res, { user: req.user }));

// Tokens are stateless JWTs; the client discards its token. The server records the event.
exports.logout = asyncHandler(async (req, res) => {
  await activity.log({
    user: req.user, action: 'USER_LOGOUT', resourceType: 'Auth', resourceId: req.user._id,
    description: `${req.user.name} logged out`,
  });
  ok(res, null, { message: 'Logged out' });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  req.user.name = req.body.name;
  await req.user.save();
  await activity.log({
    user: req.user, action: 'PROFILE_UPDATED', resourceType: 'User', resourceId: req.user._id,
    description: `${req.user.name} updated their profile`,
  });
  ok(res, { user: req.user }, { message: 'Profile updated' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!(await user.comparePassword(req.body.currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  if (req.body.currentPassword === req.body.newPassword) {
    throw ApiError.badRequest('New password must be different from the current password');
  }
  user.password = req.body.newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // invalidates all previously issued tokens
  await user.save();
  await activity.log({
    user, action: 'PASSWORD_CHANGED', resourceType: 'User', resourceId: user._id,
    description: `${user.name} changed their password`,
  });
  ok(res, { token: signToken(user) }, { message: 'Password updated' });
});
