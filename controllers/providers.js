const { z } = require('zod');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { uploadBuffer } = require('../config/cloudinary');
const { asyncHandler, httpError } = require('../utils/helpers');

const applySchema = z.object({
  category: z.enum(['home', 'healthcare']),
  profession: z.string().trim().min(2).max(60),
  bio: z.string().trim().min(20, 'Bio must be at least 20 characters').max(500),
  experienceYears: z.coerce.number().int().min(0).max(60),
  city: z.string().trim().min(2),
  area: z.string().trim().min(2),
  cnic: z.string().trim().regex(/^\d{5}-\d{7}-\d$/, 'CNIC format: 12345-1234567-1'),
  services: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1, 'Select at least one service'),
});

// Public: approved providers offering a service (optionally in a city)
exports.list = asyncHandler(async (req, res) => {
  const filter = { status: 'approved', verified: true };
  if (req.query.service) filter.services = req.query.service;
  if (req.query.city) filter.city = req.query.city;
  const providers = await Provider.find(filter)
    .populate('user', 'name')
    .select('user profession bio experienceYears city area verified');
  res.json({ providers });
});

exports.me = asyncHandler(async (req, res) => {
  const provider = await Provider.findOne({ user: req.user._id }).populate('services', 'name');
  res.json({ provider });
});

// Provider application (multipart form: text fields + up to 3 files)
exports.apply = asyncHandler(async (req, res) => {
  let services;
  try { services = JSON.parse(req.body.services || '[]'); } catch { throw httpError(400, 'Invalid services list'); }
  const parsed = applySchema.safeParse({ ...req.body, services });
  if (!parsed.success) throw httpError(400, parsed.error.issues.map((i) => i.message).join(', '));

  const files = req.files || {};
  if (!files.cnicFile) throw httpError(400, 'A copy of your CNIC is required');

  const existing = await Provider.findOne({ user: req.user._id });
  if (existing && existing.status !== 'rejected') throw httpError(409, `Your application is already ${existing.status}`);

  const valid = await Service.countDocuments({ _id: { $in: parsed.data.services }, category: parsed.data.category, isActive: true });
  if (valid !== parsed.data.services.length) throw httpError(400, 'Selected services do not match your category');

  const documents = [];
  for (const [field, label] of [['cnicFile', 'CNIC'], ['certificate', 'Certificate'], ['photo', 'Photo']]) {
    if (files[field]) {
      const up = await uploadBuffer(files[field][0].buffer);
      documents.push({ label, url: up.secure_url, publicId: up.public_id });
    }
  }

  const provider = await Provider.findOneAndUpdate(
    { user: req.user._id },
    { ...parsed.data, user: req.user._id, documents, status: 'pending', verified: false, rejectionReason: '', reviewedAt: null },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  );

  const admins = await User.find({ role: 'admin' }).select('_id');
  if (admins.length) {
    await Notification.insertMany(
      admins.map((a) => ({ user: a._id, title: 'New provider application', message: `${req.user.name} applied as ${parsed.data.profession}` }))
    );
  }
  res.status(201).json({ provider });
});
