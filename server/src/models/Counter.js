const mongoose = require('mongoose');

// Atomic sequence generator (used for human-friendly INC-/ALT- identifiers).
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

// Returns offset + n where n is an atomically incremented counter (1, 2, 3...).
counterSchema.statics.next = async function next(name, offset = 1000) {
  const doc = await this.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return offset + doc.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
