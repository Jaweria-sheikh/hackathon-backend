const mongoose = require('mongoose');
const { z } = require('zod');
const Booking = require('../models/Booking');
const BookingHistory = require('../models/BookingHistory');
const Service = require('../models/Service');
const Provider = require('../models/Provider');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');
const { STATUSES, NEXT, COMMISSION_RATE } = require('../utils/constants');
const { asyncHandler, httpError, escapeRegex, notify } = require('../utils/helpers');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const populate = [{ path: 'customer', select: 'name phone' }, { path: 'providerUser', select: 'name phone' }];
const idemKey = (req) => {
  const key = req.get('Idempotency-Key');
  if (!key || key.length < 8) throw httpError(400, 'Idempotency-Key header is required');
  return key;
};

exports.createSchema = z.object({
  serviceId: objectId,
  providerId: objectId,
  city: z.string().trim().min(2),
  area: z.string().trim().min(2),
  address: z.string().trim().min(10, 'Please enter a complete address').max(250),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  scheduledTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid time'),
  notes: z.string().trim().max(300).optional().default(''),
});

exports.statusSchema = z.object({ status: z.enum(STATUSES), note: z.string().trim().max(200).optional() });

// Customer books + pays from wallet in ONE database transaction
exports.create = asyncHandler(async (req, res) => {
  const key = idemKey(req);
  const replay = async () => {
    const tx = await Transaction.findOne({ user: req.user._id, idempotencyKey: key });
    if (!tx || !tx.booking) return null;
    return Booking.findById(tx.booking).populate(populate);
  };
  const already = await replay();
  if (already) return res.json({ booking: already, replayed: true });

  const b = req.body;
  const service = await Service.findOne({ _id: b.serviceId, isActive: true });
  if (!service) throw httpError(404, 'Service not found');
  const provider = await Provider.findOne({ _id: b.providerId, status: 'approved', verified: true, services: service._id });
  if (!provider) throw httpError(400, 'This provider is not available for the selected service');

  const when = new Date(`${b.scheduledDate}T${b.scheduledTime}:00+05:00`); // Pakistan time
  if (isNaN(when) || when < new Date()) throw httpError(400, 'Please choose a future date and time');

  const clash = await Booking.exists({
    provider: provider._id, scheduledDate: b.scheduledDate, scheduledTime: b.scheduledTime,
    status: { $in: ['Requested', 'Accepted', 'On the way', 'In Progress'] },
  });
  if (clash) throw httpError(409, 'This provider is already booked at that time. Please pick another slot');

  let booking;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Atomic debit: only succeeds if the balance is enough, so the wallet can never go negative
      const payer = await User.findOneAndUpdate(
        { _id: req.user._id, walletBalance: { $gte: service.price } },
        { $inc: { walletBalance: -service.price } },
        { new: true, session }
      );
      if (!payer) throw httpError(402, 'Insufficient wallet balance. Please top up your wallet');

      const year = new Date().getFullYear();
      const seq = await Counter.nextSeq(`booking-${year}`, session);
      const trackingId = `SH-${year}-${String(seq).padStart(4, '0')}`;

      [booking] = await Booking.create([{
        trackingId, customer: req.user._id, provider: provider._id, providerUser: provider.user,
        service: service._id, serviceName: service.name, category: service.category, price: service.price,
        city: b.city, area: b.area, address: b.address, scheduledDate: b.scheduledDate, scheduledTime: b.scheduledTime, notes: b.notes,
      }], { session });

      await BookingHistory.create([{ booking: booking._id, status: 'Requested', note: 'Booking placed and paid', changedBy: req.user._id, changedByRole: 'customer' }], { session });
      await Transaction.create([{
        user: req.user._id, type: 'payment', amount: service.price, balanceAfter: payer.walletBalance,
        booking: booking._id, description: `Payment for ${trackingId} - ${service.name}`, idempotencyKey: key,
      }], { session });
      await notify(provider.user, 'New booking', `${req.user.name} booked ${service.name} (${trackingId}) for ${b.scheduledDate} ${b.scheduledTime}`, booking._id, session);
    });
  } catch (err) {
    if (err.code === 11000) { // same idempotency key arrived twice at the same time
      const dup = await replay();
      if (dup) return res.json({ booking: dup, replayed: true });
    }
    throw err;
  } finally {
    session.endSession();
  }
  res.status(201).json({ booking: await Booking.findById(booking._id).populate(populate) });
});

exports.list = asyncHandler(async (req, res) => {
  const { status, category, q } = req.query;
  const filter = {};
  if (req.user.role === 'customer') filter.customer = req.user._id;
  if (req.user.role === 'provider') filter.providerUser = req.user._id;
  if (STATUSES.includes(status)) filter.status = status;
  if (['home', 'healthcare'].includes(category)) filter.category = category;
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 50)), 'i');
    filter.$or = [{ trackingId: rx }, { serviceName: rx }, { area: rx }];
  }
  res.json({ bookings: await Booking.find(filter).sort('-createdAt').limit(200).populate(populate) });
});

exports.getOne = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate(populate);
  if (!booking) throw httpError(404, 'Booking not found');
  const me = String(req.user._id);
  const owns = req.user.role === 'admin' || String(booking.customer._id) === me || String(booking.providerUser._id) === me;
  if (!owns) throw httpError(403, 'This is not your booking');

  const [history, transactions, provider] = await Promise.all([
    BookingHistory.find({ booking: booking._id }).sort('createdAt').populate('changedBy', 'name'),
    Transaction.find({ booking: booking._id, user: booking.customer._id }).sort('createdAt'),
    Provider.findById(booking.provider).select('profession verified'),
  ]);
  res.json({ booking, history, transactions, provider });
});

// Move a booking to its next status (with refund / payout handling)
exports.updateStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const b = await Booking.findById(req.params.id);
  if (!b) throw httpError(404, 'Booking not found');

  const u = req.user;
  const isCustomer = String(b.customer) === String(u._id);
  const isProvider = String(b.providerUser) === String(u._id);
  if (u.role === 'customer') {
    if (!isCustomer) throw httpError(403, 'This is not your booking');
    if (status !== 'Cancelled') throw httpError(403, 'Customers can only cancel a booking');
  } else if (u.role === 'provider' && !isProvider) {
    throw httpError(403, 'This is not your booking');
  }
  if (!NEXT[b.status].includes(status)) throw httpError(400, `A booking that is "${b.status}" cannot move to "${status}"`);

  const commission = Math.round(b.price * COMMISSION_RATE);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const set = { status };
      if (status === 'Completed') Object.assign(set, { completedAt: new Date(), commission });
      if (status === 'Cancelled') set.paymentStatus = 'refunded';

      // Only updates if the status is still what we read -> two people can't change it at once
      const updated = await Booking.findOneAndUpdate({ _id: b._id, status: b.status }, { $set: set }, { new: true, session });
      if (!updated) throw httpError(409, 'This booking was just updated. Please refresh');

      await BookingHistory.create([{ booking: b._id, status, note: note || '', changedBy: u._id, changedByRole: u.role }], { session });

      let refundText = '';
      if (status === 'Cancelled') {
        const cust = await User.findByIdAndUpdate(b.customer, { $inc: { walletBalance: b.price } }, { new: true, session });
        await Transaction.create([{
          user: b.customer, type: 'refund', amount: b.price, balanceAfter: cust.walletBalance, booking: b._id,
          description: `Refund for ${b.trackingId}`, idempotencyKey: `refund-${b._id}`,
        }], { session });
        refundText = ` Rs. ${b.price} was refunded to your wallet.`;
      }
      if (status === 'Completed') {
        const earning = b.price - commission;
        const prov = await User.findByIdAndUpdate(b.providerUser, { $inc: { walletBalance: earning } }, { new: true, session });
        await Transaction.create([{
          user: b.providerUser, type: 'earning', amount: earning, balanceAfter: prov.walletBalance, booking: b._id,
          description: `Earning for ${b.trackingId} (after ${Math.round(COMMISSION_RATE * 100)}% platform fee)`, idempotencyKey: `earning-${b._id}`,
        }], { session });
      }

      if (u.role !== 'customer') await notify(b.customer, `Booking ${status}`, `Your booking ${b.trackingId} is now "${status}".${refundText}`, b._id, session);
      if (u.role !== 'provider') await notify(b.providerUser, `Booking ${status}`, `Booking ${b.trackingId} was set to "${status}" by the ${u.role}.`, b._id, session);
    });
  } finally {
    session.endSession();
  }
  res.json({ booking: await Booking.findById(b._id).populate(populate) });
});

// Public tracking page (no login, no private details)
exports.track = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ trackingId: String(req.params.trackingId).trim().toUpperCase() })
    .select('trackingId serviceName category status city area scheduledDate scheduledTime createdAt');
  if (!booking) throw httpError(404, 'No booking found with this tracking ID');
  const history = await BookingHistory.find({ booking: booking._id }).sort('createdAt').select('status note createdAt');
  res.json({ booking, history });
});
