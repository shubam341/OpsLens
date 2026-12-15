const mongoose = require('mongoose');
const { SERVICE_STATUS, SERVICE_CATEGORIES, ENVIRONMENTS } = require('../config/constants');

const thresholdSchema = (warning, critical) => ({
  warning: { type: Number, default: warning, min: 0 },
  critical: { type: Number, default: critical, min: 0 },
});

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Service name is required'], trim: true, minlength: 2, maxlength: 80 },
    key: {
      type: String,
      required: [true, 'Service identifier is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Identifier may contain lowercase letters, numbers and hyphens only'],
      maxlength: 60,
    },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: { type: String, enum: SERVICE_CATEGORIES, default: 'API', index: true },
    environment: { type: String, enum: ENVIRONMENTS, default: 'Production', index: true },
    team: { type: String, required: [true, 'Owner team is required'], trim: true, maxlength: 80 },
    endpointUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || /^https?:\/\/[^\s]+$/i.test(v),
        message: 'Endpoint URL must start with http:// or https://',
      },
    },
    status: { type: String, enum: SERVICE_STATUS, default: 'Operational', index: true },
    thresholds: {
      cpu: thresholdSchema(70, 90),
      memory: thresholdSchema(75, 90),
      responseTime: thresholdSchema(500, 1000),
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

serviceSchema.index({ name: 'text', key: 'text', description: 'text', team: 'text' });

serviceSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Service', serviceSchema);
