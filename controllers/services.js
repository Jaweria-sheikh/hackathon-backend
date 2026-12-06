const { z } = require('zod');
const Service = require('../models/Service');
const { asyncHandler, httpError } = require('../utils/helpers');

exports.serviceSchema = z.object({
  name: z.string().trim().min(2).max(60),
  nameUr: z.string().trim().max(60).optional().default(''),
  category: z.enum(['home', 'healthcare']),
  description: z.string().trim().min(10).max(300),
  price: z.number().int().min(100).max(100000),
  icon: z.string().trim().default('wrench'),
  isActive: z.boolean().optional().default(true),
});

exports.list = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (['home', 'healthcare'].includes(req.query.category)) filter.category = req.query.category;
  res.json({ services: await Service.find(filter).sort('category name') });
});

exports.listAll = asyncHandler(async (req, res) => res.json({ services: await Service.find().sort('category name') }));

exports.getOne = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, isActive: true });
  if (!service) throw httpError(404, 'Service not found');
  res.json({ service });
});

exports.create = asyncHandler(async (req, res) => res.status(201).json({ service: await Service.create(req.body) }));

exports.update = asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!service) throw httpError(404, 'Service not found');
  res.json({ service });
});
