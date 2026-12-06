const mongoose = require('mongoose');

// Cache the connection so serverless (Vercel) re-uses it between requests
const cached = global._sahulatMongo || (global._sahulatMongo = { conn: null, promise: null });

module.exports = async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGO_URI, { bufferCommands: false, serverSelectionTimeoutMS: 8000 })
      .catch((err) => { cached.promise = null; throw err; });
  }
  cached.conn = await cached.promise;
  return cached.conn;
};
