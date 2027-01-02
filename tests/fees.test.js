// Fee and rank rules: the money screens all depend on these, so they are pinned down here.
process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';
const test = require('node:test');
const assert = require('node:assert/strict');

const { monthsElapsedFor, feeYearForMonth, billableMonths, naMonthSet, NA_STATUS } = require('../utils/feeHelpers');
const { withRanks } = require('../utils/rank');
const fee = require('../controllers/teacher/feeController');

const MONTHS = ['May','June','July','August','September','October','November','December','January','February','March','April'];
const at = (y, m, d) => new Date(y, m - 1, d); // local calendar date, like istNow()

test('a month falls due on the 10th', () => {
  assert.equal(monthsElapsedFor('2026-27', at(2026, 5, 9)), 0);   // May, before the 10th: nothing due yet
  assert.equal(monthsElapsedFor('2026-27', at(2026, 5, 10)), 1);  // May fee due on 10 May
  assert.equal(monthsElapsedFor('2026-27', at(2026, 12, 31)), 8); // May..December
  assert.equal(monthsElapsedFor('2026-27', at(2027, 1, 2)), 8);   // January not yet due on 2 Jan
  assert.equal(monthsElapsedFor('2026-27', at(2027, 1, 10)), 9);
  assert.equal(monthsElapsedFor('2026-27', at(2027, 4, 9)), 11);
  assert.equal(monthsElapsedFor('2026-27', at(2027, 4, 30)), 12);
});

test('a finished year is fully due and a coming year owes nothing', () => {
  assert.equal(monthsElapsedFor('2025-26', at(2027, 1, 2)), 12);
  assert.equal(monthsElapsedFor('2026-27', at(2027, 5, 20)), 12);  // after the 1 May rollover the old year is complete
  assert.equal(monthsElapsedFor('2027-28', at(2027, 1, 2)), 0);
  assert.equal(monthsElapsedFor(undefined, at(2027, 1, 2)), 8);    // no batch year: treated as the running year
});

test('the fee year of a month follows the batch year (May-December first year, January-April the next)', () => {
  assert.equal(feeYearForMonth('May', '2026-27'), 2026);
  assert.equal(feeYearForMonth('December', '2026-27'), 2026);
  assert.equal(feeYearForMonth('January', '2026-27'), 2027);
  assert.equal(feeYearForMonth('April', '2026-27'), 2027);
});

test('months marked N/A are not billed', () => {
  const na = naMonthSet([{ month: 'May', status: NA_STATUS }, { month: 'June', status: 'Paid' }]);
  assert.deepEqual([...na], ['May']);
  assert.deepEqual(billableMonths(MONTHS.slice(0, 3), na), ['June', 'July']);
  assert.deepEqual(billableMonths(MONTHS.slice(0, 2), new Set()), ['May', 'June']);
});

test('teacher dues use the same rule as students', () => {
  assert.deepEqual(fee.elapsedMonthsFor('2026-27', MONTHS, at(2027, 1, 2)), MONTHS.slice(0, 8));
  assert.equal(fee.elapsedMonthsFor('2025-26', MONTHS, at(2027, 1, 2)).length, 12);
  assert.equal(fee.elapsedMonthsFor('2027-28', MONTHS, at(2027, 1, 2)).length, 0);
});

test('ranks: equal points share a rank and students who left take no place', () => {
  assert.deepEqual(withRanks([{ points: 9 }, { points: 7 }, { points: 7 }, { points: 3 }]), [1, 2, 2, 4]);
  assert.deepEqual(withRanks([{ points: 9 }, { points: 9, isActive: false }, { points: 7 }]), [1, '-', 2]);
  assert.deepEqual(withRanks([]), []);
});
