// One-off, run once after deploying the "Email marks" button.
// Marks already saved before the button existed were emailed (or not) under the old rules; without this,
// the first "Email marks to students" press would re-email every old mark. This sets notifiedScore = score
// on every existing Score row that has never been marked, so only marks saved from now on are pending.
// DRY RUN by default. Usage: node tools/backfill-notified.js [--apply]
require("dotenv").config();
const mongoose = require("mongoose");
const Score = require("../models/Score");

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const filter = { $or: [{ notifiedScore: null }, { notifiedScore: { $exists: false } }] };
  const n = await Score.countDocuments(filter);
  console.log(`${n} score rows have no "already emailed" marker.`);
  if (process.argv.includes("--apply")) {
    const r = await Score.updateMany(filter, [{ $set: { notifiedScore: "$score" } }]);
    console.log(`Marked ${r.modifiedCount} rows as already emailed.`);
  } else {
    console.log("Nothing changed (dry run). Re-run with --apply.");
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
