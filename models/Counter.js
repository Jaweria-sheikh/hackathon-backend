const mongoose = require('mongoose');

const Counter = mongoose.model('Counter', new mongoose.Schema({ key: { type: String, unique: true }, seq: { type: Number, default: 0 } }));

// nextSeq('booking-2026') -> 1, 2, 3 ... (atomic, safe for many users at once)
Counter.nextSeq = async (key, session) => {
  const doc = await Counter.findOneAndUpdate({ key }, { $inc: { seq: 1 } }, { new: true, upsert: true, session });
  return doc.seq;
};

module.exports = Counter;
