const mongoose = require('mongoose');
const { z } = require('zod');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { asyncHandler, httpError } = require('../utils/helpers');

exports.topupSchema = z.object({ amount: z.number().int().min(100, 'Minimum top-up is Rs. 100').max(50000, 'Maximum top-up is Rs. 50,000') });

exports.get = asyncHandler(async (req, res) => {
  const transactions = await Transaction.find({ user: req.user._id }).sort('-createdAt').limit(60);
  res.json({ balance: req.user.walletBalance, transactions });
});

// Simulated top-up. The Idempotency-Key header makes double clicks / retries safe.
exports.topup = asyncHandler(async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key || key.length < 8) throw httpError(400, 'Idempotency-Key header is required');

  const find = () => Transaction.findOne({ user: req.user._id, idempotencyKey: key });
  const dup = await find();
  if (dup) return res.json({ balance: dup.balanceAfter, transaction: dup, replayed: true });

  let tx;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: req.body.amount } }, { new: true, session });
      [tx] = await Transaction.create([{
        user: req.user._id, type: 'topup', amount: req.body.amount, balanceAfter: user.walletBalance,
        description: 'Wallet top-up (simulated)', idempotencyKey: key,
      }], { session });
    });
  } catch (err) {
    if (err.code === 11000) {
      const again = await find();
      if (again) return res.json({ balance: again.balanceAfter, transaction: again, replayed: true });
    }
    throw err;
  } finally {
    session.endSession();
  }
  res.status(201).json({ balance: tx.balanceAfter, transaction: tx });
});
