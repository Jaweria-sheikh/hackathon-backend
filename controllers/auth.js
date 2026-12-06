const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { asyncHandler, httpError } = require('../utils/helpers');
const { WELCOME_BONUS } = require('../utils/constants');

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const phone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ''))
  .refine((s) => /^(\+92|0)3\d{9}$/.test(s), 'Enter a valid mobile number like 0300-1234567');

exports.registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone,
  password: z.string().min(8, 'Password must be at least 8 characters').regex(/[A-Za-z]/, 'Password needs a letter').regex(/\d/, 'Password needs a number'),
  role: z.enum(['customer', 'provider', 'admin']).default('customer'),
  inviteCode: z.string().optional(),
});

exports.loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

exports.register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, role, inviteCode } = req.body;

  if (role === 'admin' && (!process.env.ADMIN_INVITE_CODE || inviteCode !== process.env.ADMIN_INVITE_CODE)) {
    throw httpError(403, 'Invalid admin invite code');
  }
  if (await User.exists({ email })) throw httpError(409, 'An account with this email already exists');

  const bonus = role === 'customer' ? WELCOME_BONUS : 0;
  const user = await User.create({ name, email, phone, password, role, walletBalance: bonus });
  if (bonus) {
    await Transaction.create({
      user: user._id, type: 'topup', amount: bonus, balanceAfter: bonus,
      description: 'Welcome bonus (simulated)', idempotencyKey: `welcome-${user._id}`,
    });
  }
  res.status(201).json({ token: sign(user._id), user });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.matchPassword(req.body.password))) throw httpError(401, 'Incorrect email or password');
  if (!user.isActive) throw httpError(403, 'This account has been disabled');
  res.json({ token: sign(user._id), user });
});
