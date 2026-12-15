const mongoose = require('mongoose');
const { RESOURCE_TYPES } = require('../config/constants');

const activityLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    action: { type: String, required: true, trim: true, index: true },
    resourceType: { type: String, enum: RESOURCE_TYPES, required: true, index: true },
    resourceId: { type: String, default: '' },
    description: { type: String, required: true, maxlength: 500 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ resourceType: 1, resourceId: 1 });

activityLogSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('ActivityLog', activityLogSchema);
