const mongoose = require('mongoose');

const readingSchema = new mongoose.Schema({
  shipmentId: { type: String, required: true, index: true },
  ts: { type: Date, required: true },
  temperature: { type: Number, required: true, min: -60, max: 80 },
  humidity: { type: Number, default: 85, min: 0, max: 100 },
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },
  source: { type: String, enum: ['sensor', 'handoff', 'creation', 'manual', 'simulated'], default: 'sensor' },
}, { timestamps: true });

readingSchema.index({ shipmentId: 1, ts: 1 });

module.exports = mongoose.model('Reading', readingSchema);
