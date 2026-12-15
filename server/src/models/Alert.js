const mongoose = require('mongoose');
const { SEVERITIES } = require('../config/constants');
const Counter = require('./Counter');

const alertSchema = new mongoose.Schema(
  {
    alertId: { type: String, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    severity: { type: String, enum: SEVERITIES, required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
    source: { type: String, enum: ['SIMULATED_MONITORING', 'MANUAL'], default: 'SIMULATED_MONITORING' },
    metric: { type: String, enum: ['cpu', 'memory', 'responseTime', 'health', null], default: null },
    value: { type: Number, default: null },
    threshold: { type: Number, default: null },
    acknowledged: { type: Boolean, default: false, index: true },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acknowledgedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

alertSchema.index({ title: 'text', description: 'text', alertId: 'text' });
alertSchema.index({ createdAt: -1 });

alertSchema.pre('validate', async function assignId() {
  if (this.isNew && !this.alertId) {
    const n = await Counter.next('alert', 1000);
    this.alertId = `ALT-${n}`;
  }
});

alertSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Alert', alertSchema);
