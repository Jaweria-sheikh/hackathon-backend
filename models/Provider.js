const mongoose = require('mongoose');
const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name });

const schema = new mongoose.Schema(
  {
    user: { ...ref('User'), required: true, unique: true },
    category: { type: String, enum: ['home', 'healthcare'], required: true },
    profession: { type: String, required: true, trim: true },
    bio: { type: String, required: true, trim: true },
    experienceYears: { type: Number, default: 0, min: 0 },
    city: { type: String, required: true },
    area: { type: String, required: true },
    cnic: { type: String, required: true },
    services: [ref('Service')],
    documents: [{ label: String, url: String, publicId: String }],
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    verified: { type: Boolean, default: false },
    rejectionReason: { type: String, default: '' },
    reviewedBy: ref('User'),
    reviewedAt: Date,
  },
  { timestamps: true }
);
schema.index({ status: 1, services: 1, city: 1 });

module.exports = mongoose.model('Provider', schema);
