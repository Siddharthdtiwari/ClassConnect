// The months of an academic year (May of the start year to April of the next), the same rule as utils/academicYear.js on the server.
const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function academicMonthList(academicYear) {
  const start = parseInt(String(academicYear || "").split("-")[0], 10);
  if (!Number.isFinite(start)) return [];
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((4 + i) % 12) + 1;
    return { month, year: month >= 5 ? start : start + 1, name: NAMES[month - 1] };
  });
}

// Position of this month in the academic year, or the closest month when today is outside it.
export function currentMonthIndex(months) {
  const now = new Date(Date.now() + 19800000); // India time
  const ym = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const i = months.findIndex((m) => m.year * 12 + (m.month - 1) === ym);
  if (i >= 0) return i;
  return months.length && ym < months[0].year * 12 + (months[0].month - 1) ? 0 : months.length - 1;
}

// First and last day of the academic year (YYYY-MM-DD).
export function academicYearRange(academicYear) {
  const start = parseInt(String(academicYear || "").split("-")[0], 10);
  if (!Number.isFinite(start)) return null;
  return { start: `${start}-05-01`, end: `${start + 1}-04-30` };
}

// Date boxes marked data-ay only take days inside the academic year being viewed: the calendar stops at its ends and a value outside is pulled in.
export function limitDatesToYear(academicYear) {
  const r = academicYearRange(academicYear);
  if (!r) return;
  document.querySelectorAll("input[type=date][data-ay]").forEach((el) => {
    el.min = r.start; el.max = r.end;
    if (el.value && el.value < r.start) el.value = r.start;
    else if (el.value && el.value > r.end) el.value = r.end;
  });
}
