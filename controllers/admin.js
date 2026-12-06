const { z } = require('zod');
const User = require('../models/User');
const Provider = require('../models/Provider');
const Booking = require('../models/Booking');
const { asyncHandler, httpError, escapeRegex, notify } = require('../utils/helpers');

exports.reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(200).optional().default(''),
});

exports.stats = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const [customers, providers, pending, totalBookings, byStatus, byCategory, byArea, revenue, daily] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Provider.countDocuments({ status: 'approved' }),
    Provider.countDocuments({ status: 'pending' }),
    Booking.countDocuments(),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: { city: '$city', area: '$area' }, count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    Booking.aggregate([{ $match: { status: 'Completed' } }, { $group: { _id: null, gross: { $sum: '$price' }, commission: { $sum: '$commission' }, jobs: { $sum: 1 } } }]),
    Booking.aggregate([
      { $match: { status: 'Completed', completedAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: 'Asia/Karachi' } }, gross: { $sum: '$price' }, commission: { $sum: '$commission' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const rev = revenue[0] || { gross: 0, commission: 0, jobs: 0 };
  res.json({
    counts: { customers, providers, pending, totalBookings },
    byStatus: byStatus.map((r) => ({ label: r._id, value: r.count })),
    byCategory: byCategory.map((r) => ({ label: r._id, value: r.count })),
    byArea: byArea.map((r) => ({ label: `${r._id.area}, ${r._id.city}`, value: r.count })),
    revenue: { gross: rev.gross, commission: rev.commission, jobs: rev.jobs },
    daily: daily.map((d) => ({ date: d._id, gross: d.gross, commission: d.commission })),
  });
});

exports.users = asyncHandler(async (req, res) => {
  const filter = {};
  if (['customer', 'provider', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 50)), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  res.json({ users: await User.find(filter).sort('-createdAt').limit(200) });
});

exports.toggleUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw httpError(400, 'You cannot disable your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  user.isActive = !user.isActive;
  await user.save();
  res.json({ user });
});

exports.providers = asyncHandler(async (req, res) => {
  const filter = {};
  if (['pending', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 50)), 'i');
    const ids = (await User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id')).map((u) => u._id);
    filter.$or = [{ profession: rx }, { city: rx }, { user: { $in: ids } }];
  }
  const providers = await Provider.find(filter).sort('-createdAt').limit(200).populate('user', 'name email phone').populate('services', 'name');
  res.json({ providers });
});

exports.review = asyncHandler(async (req, res) => {
  const { action, reason } = req.body;
  const provider = await Provider.findById(req.params.id);
  if (!provider) throw httpError(404, 'Application not found');
  if (action === 'reject' && !reason) throw httpError(400, 'Please give a reason for rejection');

  provider.status = action === 'approve' ? 'approved' : 'rejected';
  provider.verified = action === 'approve';
  provider.rejectionReason = action === 'reject' ? reason : '';
  provider.reviewedBy = req.user._id;
  provider.reviewedAt = new Date();
  await provider.save();

  await notify(
    provider.user,
    action === 'approve' ? 'Application approved' : 'Application rejected',
    action === 'approve' ? 'Congratulations! You are now a verified Sahulat provider and can receive bookings.' : `Your application was rejected: ${reason}. You can fix the issue and apply again.`
  );
  res.json({ provider });
});
