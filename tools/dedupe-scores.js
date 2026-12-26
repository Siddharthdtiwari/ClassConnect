// Finds duplicate Score rows (same test and student). DRY RUN by default: prints counts only.
// Run with --apply to keep the newest row of each pair and delete the rest.
// Usage: node tools/dedupe-scores.js [--apply]
require("dotenv").config();
const mongoose = require("mongoose");
const Score = require("../models/Score");

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const dupes = await Score.aggregate([
    { $group: { _id: { t: "$testId", s: "$studentId" }, ids: { $push: { id: "$_id", at: "$updatedAt" } }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
  ]);
  console.log(`${dupes.length} test/student pairs have duplicate score rows.`);
  if (process.argv.includes("--apply")) {
    let removed = 0;
    for (const d of dupes) {
      const sorted = d.ids.sort((a, b) => new Date(b.at) - new Date(a.at));
      const drop = sorted.slice(1).map((x) => x.id);
      const r = await Score.deleteMany({ _id: { $in: drop } });
      removed += r.deletedCount;
    }
    console.log(`Removed ${removed} older duplicate rows. Recalculate points afterwards.`);
  } else {
    console.log("Nothing changed (dry run). Re-run with --apply to delete the older duplicates.");
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
