const ActivityLog = require('../models/ActivityLog');
const config = require('../config/env');

/**
 * Persist an audit-trail entry. Logging must never break the primary request,
 * so failures are reported but swallowed.
 */
async function log({ user, action, resourceType, resourceId, description, metadata }) {
  try {
    return await ActivityLog.create({
      user: user ? user._id || user : null,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      description,
      metadata,
    });
  } catch (err) {
    if (!config.isTest) console.error('[activity] failed to write log:', err.message);
    return null;
  }
}

module.exports = { log };
