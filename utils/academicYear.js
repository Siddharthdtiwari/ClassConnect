/**
 * Academic Year Utilities - SIMPLE VERSION (No Database)
 * Auto-calculates academic year based on May-April cycle
 * Returns format: YYYY-YY (e.g., 2025-26, 2026-27)
 */

/**
 * Calculate current academic year based on May-April cycle
 * May onwards: current year - next year (e.g., May 2025 → 2025-26)
 * January-April: previous year - current year (e.g., March 2026 → 2025-26)
 * @returns {string} Academic year in format "YYYY-YY" (e.g., "2025-26")
 */
function calculateCurrentAcademicYear() {
  const now = require("./istDate").istNow(); // the centre's calendar, not the server's
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-indexed (Jan=1, Dec=12)

  if (month >= 5) {
    // May onwards: current year - next year (e.g., 2025-26)
    return `${year}-${String(year + 1).slice(2)}`;
  } else {
    // January-April: previous year - current year (e.g., 2025-26)
    return `${year - 1}-${String(year).slice(2)}`;
  }
}

/**
 * Generate list of available academic years (current + past years)
 * @param {number} pastYears - Number of past years to include (default: 5)
 * @returns {Array<string>} Array of academic years in format "YYYY-YY"
 */
function getAvailableAcademicYears(pastYears = 5) {
  const currentYear = calculateCurrentAcademicYear();
  const years = [currentYear];

  // Extract start year from current academic year (e.g., "2025-26" → 2025)
  const startYear = parseInt(currentYear.split('-')[0]);

  // Generate past academic years
  for (let i = 1; i <= pastYears; i++) {
    const year = startYear - i;
    years.push(`${year}-${String(year + 1).slice(2)}`);
  }

  return years;
}

// Test cases:
// March 21, 2026 → month=3 < 5 → returns "2025-26" ✓
// June 1, 2026  → month=6 ≥ 5 → returns "2026-27" ✓
// May 1, 2025   → month=5 ≥ 5 → returns "2025-26" ✓

/** True when a YYYY-MM-DD day falls inside the academic year (1 May of the start year to 30 April of the next). */
function dateInAcademicYear(dateStr, academicYear) {
  const start = parseInt(String(academicYear).split("-")[0], 10);
  const d = String(dateStr || "").slice(0, 10);
  if (!Number.isFinite(start) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return d >= `${start}-05-01` && d <= `${start + 1}-04-30`;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * The 12 months of an academic year in order, May of the start year to April of the next:
 * academicMonthList("2026-27") -> [{ month: 5, year: 2026, name: "May" }, ... { month: 4, year: 2027, name: "April" }]
 */
function academicMonthList(academicYear) {
  const start = parseInt(String(academicYear).split("-")[0], 10);
  if (!Number.isFinite(start)) return [];
  const out = [];
  for (let i = 0; i < 12; i++) {
    const month = ((4 + i) % 12) + 1; // 5..12, 1..4
    out.push({ month, year: month >= 5 ? start : start + 1, name: MONTH_NAMES[month - 1] });
  }
  return out;
}

/** The calendar year a month falls in, inside the given academic year (May-Dec = start year, Jan-Apr = next year). */
function calendarYearFor(academicYear, month) {
  const start = parseInt(String(academicYear).split("-")[0], 10);
  return Number(month) >= 5 ? start : start + 1;
}

/**
 * Which month to show on a month-by-month page: the one asked for (1-12) if it is a real month, otherwise this month
 * when it lies inside the academic year, otherwise the first month (year not started yet) or the last (year over).
 * The calendar year always comes from the academic year, never from the request.
 */
function resolveAcademicMonth(academicYear, requestedMonth) {
  const list = academicMonthList(academicYear);
  const asked = parseInt(requestedMonth, 10);
  let idx = list.findIndex((m) => m.month === asked);
  if (idx < 0) {
    const now = require("./istDate").istNow();
    const ym = now.getFullYear() * 12 + now.getMonth();
    idx = list.findIndex((m) => m.year * 12 + (m.month - 1) === ym);
    if (idx < 0) idx = ym < list[0].year * 12 + (list[0].month - 1) ? 0 : list.length - 1;
  }
  const cur = list[idx];
  return { ...cur, index: idx, prev: idx > 0 ? list[idx - 1] : null, next: idx < list.length - 1 ? list[idx + 1] : null, list };
}

module.exports = {
  calculateCurrentAcademicYear,
  getAvailableAcademicYears,
  academicMonthList,
  calendarYearFor,
  resolveAcademicMonth,
  dateInAcademicYear,
  MONTH_NAMES
};
