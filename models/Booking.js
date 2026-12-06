const mongoose = require('mongoose');
const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required: true });
const { STATUSES } = require('../utils/constants');

const schema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true }, // SH-2026-0001
    customer: ref('User'),
    provider: ref('Provider'),
    providerUser: ref('User'), // the provider's login account (used for ownership checks)
    service: ref('Service'),
    serviceName: String, // snapshots, so old bookings never change if a service is edited
    category: String,
    price: { type: Number, required: true },
    commission: { type: Number, default: 0 },
    city: String,
    area: String,
    address: String,
    scheduledDate: String, // YYYY-MM-DD (Pakistan time)
    scheduledTime: String, // HH:mm
    notes: { type: String, default: '' },
    status: { type: String, enum: STATUSES, default: 'Requested' },
    paymentStatus: { type: String, enum: ['paid', 'refunded'], default: 'paid' },
    completedAt: Date,
  },
  { timestamps: true }
);
schema.index({ customer: 1, createdAt: -1 });
schema.index({ providerUser: 1, createdAt: -1 });
schema.index({ provider: 1, scheduledDate: 1, scheduledTime: 1 });

module.exports = mongoose.model('Booking', schema);
