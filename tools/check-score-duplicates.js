// READ ONLY. Lists any student who has more than one score for the same test (which would stop the unique index from being built).
// Usage: node tools/check-score-duplicates.js   (uses MONGODB_URI from .env; it only runs an aggregate and prints counts)
require("dotenv").config();
const mongoose = require("mongoose");
(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const dups = await mongoose.connection.collection("scores").aggregate([
    { $group: { _id: { testId: "$testId", studentId: "$studentId" }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $limit: 50 },
  ]).toArray();
  console.log(dups.length ? `${dups.length}+ duplicated (test, student) pairs:` : "No duplicates: the unique index can be built.");
  dups.forEach((d) => console.log(`test ${d._id.testId}  student ${d._id.studentId}  x${d.n}`));
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
