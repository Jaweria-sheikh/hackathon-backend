const mongoose = require('mongoose');
const { STATUSES } = require('../utils/constants');

// One row per status change. Rows can be created but NEVER edited or deleted.
const schema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    status: { type: String, enum: STATUSES, required: true },
    note: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByRole: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const block = function (next) {
  next(new Error('Booking history is immutable'));
};
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne', 'deleteMany', 'findOneAndDelete'].forEach((op) =>
  schema.pre(op, block)
);
schema.pre('deleteOne', { document: false, query: true }, block);
schema.pre('deleteOne', { document: true, query: false }, block);
schema.pre('save', function (next) {
  if (!this.isNew) return next(new Error('Booking history is immutable'));
  next();
});

module.exports = mongoose.model('BookingHistory', schema);
