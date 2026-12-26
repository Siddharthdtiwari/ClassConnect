const mongoose = require("mongoose");

/**
 * Rate-limit counters kept in MongoDB so every Vercel function instance shares them
 * (the default in-memory store resets on every cold start and is not shared, which makes
 * a limit like "20 logins per 15 minutes" meaningless on serverless).
 * If the database is unreachable the limiter fails open: a limit must never lock real users out.
 */
class MongoRateStore {
  constructor(name) {
    this.prefix = `${name}:`;
    this.windowMs = 60 * 1000;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  _col() {
    if (mongoose.connection.readyState !== 1) return null;
    const col = mongoose.connection.collection("ratelimits");
    if (!MongoRateStore._indexed) {
      MongoRateStore._indexed = true;
      col.createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { MongoRateStore._indexed = false; });
    }
    return col;
  }

  async increment(key) {
    const resetFallback = new Date(Date.now() + this.windowMs);
    try {
      // The first request on a cold serverless instance may arrive before the database is
      // connected; connect now rather than letting that request skip the limit.
      if (mongoose.connection.readyState !== 1) await require("../middlewares/auth").connectDB();
      const col = this._col();
      if (!col) return { totalHits: 1, resetTime: resetFallback };
      const now = new Date();
      const next = new Date(now.getTime() + this.windowMs);
      const doc = await col.findOneAndUpdate(
        { _id: this.prefix + key },
        [{
          $set: {
            count: { $cond: [{ $gt: ["$resetAt", now] }, { $add: ["$count", 1] }, 1] },
            resetAt: { $cond: [{ $gt: ["$resetAt", now] }, "$resetAt", next] },
          },
        }],
        { upsert: true, returnDocument: "after" }
      );
      const d = doc && (doc.value || doc);
      return { totalHits: d.count, resetTime: d.resetAt };
    } catch (err) {
      return { totalHits: 1, resetTime: resetFallback };
    }
  }

  async decrement(key) {
    try {
      const col = this._col();
      if (col) await col.updateOne({ _id: this.prefix + key, count: { $gt: 0 } }, { $inc: { count: -1 } });
    } catch (e) { /* ignore */ }
  }

  async resetKey(key) {
    try {
      const col = this._col();
      if (col) await col.deleteOne({ _id: this.prefix + key });
    } catch (e) { /* ignore */ }
  }
}

module.exports = MongoRateStore;
