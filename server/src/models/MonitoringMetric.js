const mongoose = require('mongoose');

const monitoringMetricSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    cpu: { type: Number, required: true, min: 0, max: 100 },
    memory: { type: Number, required: true, min: 0, max: 100 },
    responseTime: { type: Number, required: true, min: 0 },
    uptime: { type: Number, required: true, min: 0, max: 100 },
    health: { type: String, enum: ['healthy', 'warning', 'critical'], required: true },
    simulated: { type: Boolean, default: true },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

monitoringMetricSchema.index({ service: 1, timestamp: -1 });
monitoringMetricSchema.index({ timestamp: -1 });

monitoringMetricSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('MonitoringMetric', monitoringMetricSchema);
