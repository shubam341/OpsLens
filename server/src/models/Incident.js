const mongoose = require('mongoose');
const { SEVERITIES, INCIDENT_STATUS, SEVERITY_RANK } = require('../config/constants');
const Counter = require('./Counter');

const noteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const timelineSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['created', 'assigned', 'status_changed', 'note_added', 'updated', 'resolved', 'reopened', 'alert_linked'],
      required: true,
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentId: { type: String, unique: true, index: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 4000 },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: [true, 'Affected service is required'], index: true },
    severity: { type: String, enum: SEVERITIES, required: true, default: 'Medium', index: true },
    severityRank: { type: Number, default: 2, index: true },
    status: { type: String, enum: INCIDENT_STATUS, default: 'Open', index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resolutionNotes: { type: String, trim: true, maxlength: 4000, default: '' },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: [noteSchema], default: [] },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true }
);

incidentSchema.index({ title: 'text', description: 'text', incidentId: 'text' });
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });

incidentSchema.pre('validate', async function assignId() {
  if (this.isNew || this.isModified('severity')) this.severityRank = SEVERITY_RANK[this.severity] || 2;
  if (this.isNew && !this.incidentId) {
    const n = await Counter.next('incident', 1000);
    this.incidentId = `INC-${n}`;
  }
});

incidentSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    delete ret.severityRank;
    if (Array.isArray(ret.notes)) ret.notes = ret.notes.map((n) => ({ ...n, id: String(n._id), _id: undefined }));
    if (Array.isArray(ret.timeline)) ret.timeline = ret.timeline.map((t) => ({ ...t, id: String(t._id), _id: undefined }));
    return ret;
  },
});

module.exports = mongoose.model('Incident', incidentSchema);
