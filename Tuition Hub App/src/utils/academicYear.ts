// The centre's year runs May to April. Screens that go month by month only offer the months of the academic year being viewed.
const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface AyMonth { month: number; year: number; name: string }

/** Start year of the academic year that today (India time) falls in: May 2026 to April 2027 -> 2026. */
export function currentAcademicStartYear(now: Date = new Date(Date.now() + 19800000)): number {
  const y = now.getUTCFullYear();
  return now.getUTCMonth() >= 4 ? y : y - 1;
}

/** The 12 months of the academic year in order, May first and April last. */
export function academicMonths(startYear: number = currentAcademicStartYear()): AyMonth[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((4 + i) % 12) + 1;
    return { month, year: month >= 5 ? startYear : startYear + 1, name: NAMES[month - 1] };
  });
}

/** The calendar year a month (1-12) falls in, for the current academic year. */
export function calendarYearFor(month: number, startYear: number = currentAcademicStartYear()): number {
  return month >= 5 ? startYear : startYear + 1;
}

/** Index of today's month in the list (the current year always contains today). */
export function currentMonthIndex(list: AyMonth[] = academicMonths()): number {
  const now = new Date(Date.now() + 19800000);
  const i = list.findIndex((m) => m.month === now.getUTCMonth() + 1);
  return i < 0 ? 0 : i;
}
