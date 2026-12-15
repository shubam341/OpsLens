const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, buildMeta } = require('../utils/pagination');
const escapeRegex = require('../utils/escapeRegex');

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = {};
  if (req.query.resourceType) filter.resourceType = req.query.resourceType;
  if (req.query.user) filter.user = req.query.user;
  if (req.query.action) filter.action = req.query.action;
  if (req.query.q) filter.description = new RegExp(escapeRegex(req.query.q.trim()), 'i');
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  const [logs, total, actions] = await Promise.all([
    ActivityLog.find(filter).populate('user', 'name email role').sort({ createdAt: -1 }).skip(skip).limit(limit),
    ActivityLog.countDocuments(filter),
    ActivityLog.distinct('action'),
  ]);
  ok(res, logs, { meta: { ...buildMeta(total, page, limit), actions: actions.sort() } });
});
