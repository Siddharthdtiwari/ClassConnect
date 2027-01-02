const { ACADEMIC_MONTHS } = require("./constants");
const { istNow } = require("./istDate");

// A fee row stored with this status means the month simply does not apply to the
// student — they joined mid-year, or took a break. It is neither paid nor due, so
// it stays out of receivables, defaulters and the collection sheet.
const NA_STATUS = "NA";

// Offered as suggestions in the UI — a teacher can still type their own.
const NA_REASONS = [
  "Joined mid-year",
  "Left the class",
  "On a break",
  "Fee waived",
  "Admission not confirmed",
];

// The academic year runs May -> April, so January onwards falls in the next calendar year.
function feeYearForMonth(month, academicYearStr) {
  const idx = ACADEMIC_MONTHS.indexOf(month);
  const startYear = parseInt(String(academicYearStr || "").split("-")[0], 10);
  if (idx === -1 || Number.isNaN(startYear)) return new Date().getFullYear();
  return idx < 8 ? startYear : startYear + 1;
}

// Months marked not-applicable, out of one student's fee records.
function naMonthSet(feeRecords = []) {
  return new Set(
    feeRecords.filter((f) => f.status === NA_STATUS).map((f) => f.month)
  );
}

// Months the student is actually liable for, out of the ones passed in.
function billableMonths(months, naMonths) {
  if (!naMonths || naMonths.size === 0) return months;
  return months.filter((m) => !naMonths.has(m));
}

// THE rule for "how many months of a batch's year have fallen due", used by every fee screen, PDF, report and payment check.
// A month falls due on the 10th. A batch whose year has ended is fully due, a batch whose year has not started owes nothing,
// and the running year counts up to this month (or the month before, until the 10th).
const FEE_DUE_DAY = 10;
const CALENDAR_TO_ACADEMIC = { 4: 0, 5: 1, 6: 2, 7: 3, 8: 4, 9: 5, 10: 6, 11: 7, 0: 8, 1: 9, 2: 10, 3: 11 };
function monthsElapsedFor(academicYearStr, now = istNow()) {
  const idx = CALENDAR_TO_ACADEMIC[now.getMonth()];
  const running = now.getDate() >= FEE_DUE_DAY ? idx + 1 : idx;
  const runningStart = now.getMonth() >= 4 ? now.getFullYear() : now.getFullYear() - 1;
  const start = parseInt(String(academicYearStr || "").split("-")[0], 10);
  if (Number.isNaN(start) || start === runningStart) return running;
  return start < runningStart ? 12 : 0;
}

module.exports = { monthsElapsedFor, FEE_DUE_DAY, NA_STATUS, NA_REASONS, feeYearForMonth, naMonthSet, billableMonths };
