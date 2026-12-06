const Notification = require('../models/Notification');

// Lets us use async/await in Express 4 routes without try/catch everywhere
exports.asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

exports.httpError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

exports.escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Store a notification in MongoDB (optionally inside a transaction session)
exports.notify = (userId, title, message, bookingId, session) =>
  Notification.create([{ user: userId, title, message, booking: bookingId }], { session });
