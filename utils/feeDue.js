// What a student owes right now, worked out with the same rule as the fee page (utils/feeHelpers.monthsElapsedFor):
// months that have fallen due and have no fee row at all (a Paid, Pending or N/A row settles the month).
const Fee = require("../models/Fee");
const { monthsElapsedFor, feeYearForMonth } = require("./feeHelpers");
const { ACADEMIC_MONTHS } = require("./constants");

async function studentFeeDue(student) {
  try {
    if (!student || !student.batch) return { amount: 0, months: [] };
    const batchId = student.batch._id || student.batch;
    const academicYear = student.batch.academicYear;
    const elapsed = monthsElapsedFor(academicYear);
    const rows = await Fee.find({ studentId: student.studentId, batch: batchId }).select("month year").lean();
    const months = [];
    for (let i = 0; i < elapsed && i < ACADEMIC_MONTHS.length; i++) {
      const m = ACADEMIC_MONTHS[i];
      const y = feeYearForMonth(m, academicYear);
      if (!rows.some((r) => r.month === m && Number(r.year) === y)) months.push(m);
    }
    return { amount: months.length * Number(student.monthlyFee || 0), months };
  } catch (e) {
    return { amount: 0, months: [] };
  }
}
module.exports = { studentFeeDue };
