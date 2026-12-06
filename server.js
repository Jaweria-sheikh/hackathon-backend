require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // Vercel sits behind a proxy

app.use(helmet());
const allowed = (process.env.CLIENT_URL || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => (!origin || allowed.includes(origin) ? cb(null, true) : cb(new Error('Not allowed by CORS'))),
}));
app.use(express.json({ limit: '1mb' }));

// Connect to MongoDB Atlas (cached between requests)
app.use(async (req, res, next) => {
  try { await connectDB(); next(); } catch (err) { next(err); }
});

app.get('/', (req, res) => res.json({ ok: true, name: 'Sahulat API' }));

app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300 }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 60, message: { message: 'Too many attempts. Try again in a few minutes' } }), require('./routes/auth'));
app.use('/api/services', require('./routes/services'));
app.use('/api/providers', require('./routes/providers'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/track', require('./routes/track'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/wallet', require('./routes/wallet'));
app.use('/api/admin', require('./routes/admin'));

app.use(notFound);
app.use(errorHandler);

// Local: start a server. On Vercel: export the app and Vercel runs it.
if (!process.env.VERCEL) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Sahulat API running on http://localhost:${port}`));
}
module.exports = app;
