const mongoose = require('mongoose');

// Append-only hash chain of custody events. Each record stores the canonical JSON body,
// the previous record's hash and its own hash = SHA-256(prevHash + body).
const custodyEventSchema = new mongoose.Schema({
  shipmentId: { type: String, required: true, index: true },
  eventNo: { type: Number, required: true },
  body: { type: String, required: true },
  prevHash: { type: String, required: true },
  hash: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

custodyEventSchema.index({ shipmentId: 1, eventNo: 1 }, { unique: true });

const refuse = () => {
  throw new Error('custody events are write-once: updates and deletes are not allowed');
};

['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne', 'deleteOne', 'deleteMany',
  'findOneAndDelete', 'findOneAndRemove'].forEach((hook) => custodyEventSchema.pre(hook, refuse));
custodyEventSchema.pre('save', function guardSave(next) {
  if (!this.isNew) return next(new Error('custody events are write-once'));
  return next();
});
custodyEventSchema.pre('deleteOne', { document: true, query: false }, refuse);

module.exports = mongoose.model('CustodyEvent', custodyEventSchema);
