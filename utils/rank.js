const Batch = require("../models/Batch");
const User = require("../models/User");

/**
 * A student's rank across the whole academic year (every batch of that year), by points.
 * Students on equal points share a rank. Returns "-" if the student cannot be ranked.
 * `student.batch` may be a populated batch or just its id.
 */
async function yearRank(student) {
  if (!student || !student.batch) return "-";
  const batchId = student.batch._id || student.batch;
  let academicYear = student.batch.academicYear;
  if (!academicYear) {
    const b = await Batch.findById(batchId).select("academicYear").lean();
    academicYear = b && b.academicYear;
  }
  if (!academicYear) return "-";
  const batchIds = await Batch.find({ academicYear }).distinct("_id");
  const points = Number(student.points || 0);
  const ahead = await User.countDocuments({ batch: { $in: batchIds }, isActive: { $ne: false }, points: { $gt: points } });
  return ahead + 1;
}

/**
 * Ranks for a list already sorted by points (high to low). Equal points share a rank: 1, 2, 2, 4.
 * Every leaderboard and dashboard uses this, so a student sees the same number everywhere.
 */
function withRanks(sorted, points = (s) => Number(s.points) || 0) {
  // Students who have left (isActive === false) take no place and get "-": the rank is among current students only.
  let rank = 0, prev, seen = 0;
  return sorted.map((s) => {
    if (s && s.isActive === false) return "-";
    const p = points(s);
    seen++;
    if (seen === 1 || p !== prev) rank = seen;
    prev = p;
    return rank;
  });
}

module.exports = { yearRank, withRanks };
