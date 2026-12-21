const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  shipmentId: { type: String, required: true, index: true },
  level: { type: Number, enum: [1, 2, 3], required: true },
  risk: { type: Number, default: null },
  remainingDays: { type: Number, default: null },
  message: { type: String, required: true },
  delivered: { type: Boolean, default: false },
  channel: { type: String, default: 'outbox' },
  acknowledged: { type: Boolean, default: false },
  acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('Alert', alertSchema);
