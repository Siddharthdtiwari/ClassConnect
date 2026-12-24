const mongoose = require("mongoose");

// One row per scheduled job per day. The unique key is what stops a retried or
// double-fired cron request from emailing the staff twice.
const cronRunSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    status: { type: String, enum: ["running", "done", "failed"], default: "running" },
    detail: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.models.CronRun || mongoose.model("CronRun", cronRunSchema);
