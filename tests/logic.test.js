// Run with: npm test
process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';
const test = require('node:test');
const assert = require('node:assert/strict');

const { cleanText, cleanMobile, cleanUrl } = require('../utils/inputClean');
const fee = require('../controllers/teacher/feeController');

const MONTHS = ['May','June','July','August','September','October','November','December','January','February','March','April'];

test('text cleaning removes tags and control characters, keeps normal names', () => {
  assert.equal(cleanText(100)('<img src=x onerror=alert(1)>Asha'), 'img src=x onerror=alert(1)Asha');
  assert.equal(cleanText(100)('O\'Brien  Singh'), "O'Brien Singh");
  assert.equal(cleanText(5)('abcdefgh'), 'abcde');
});

test('mobile cleaning keeps digits and the usual separators only', () => {
  assert.equal(cleanMobile('99674 66955'), '99674 66955');
  assert.equal(cleanMobile('<b>9967466955</b>'), 'b9967466955b');
});

test('urls: only http and https survive', () => {
  assert.equal(cleanUrl('javascript:alert(1)'), '');
  assert.equal(cleanUrl('https://example.com/a.pdf'), 'https://example.com/a.pdf');
});

test('fee defaulters: a month is due from the 10th', () => {
  const m = fee.monthsBeforeCurrent;
  assert.deepEqual(m(MONTHS, new Date(2027, 4, 5)), []);            // 5 May: nothing due yet
  assert.deepEqual(m(MONTHS, new Date(2027, 4, 10)), ['May']);      // 10 May: May is due
  assert.deepEqual(m(MONTHS, new Date(2027, 5, 9)), ['May']);       // 9 June: only May
  assert.equal(m(MONTHS, new Date(2028, 3, 20)).length, 12);        // 20 April: whole year
  assert.equal(m(MONTHS, new Date(2027, 0, 3)).length, 8);          // 3 Jan: May..Dec
});

test('bulk fee save rejects bad rows with a specific reason and saves nothing', async () => {
  const std = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const row = (over) => ({ studentId: 'S1', standard: std, month: 'May', year: 2026, amount: 100, method: 'Cash', ...over });
  const cases = [
    [row({ month: 'Smarch' }), /month/i],
    [row({ standard: 'bbbbbbbbbbbbbbbbbbbbbbbb' }), /batch/i],
    [row({ studentId: { $ne: null } }), /student id/i],
    [row({ amount: -5 }), /amount/i],
    [row({ method: 'Bitcoin' }), /method/i],
  ];
  for (const [r, why] of cases) {
    const out = await fee.applyBulkFeeUpdates([r], [std]);
    assert.equal(out.ok, false, JSON.stringify(r));
    assert.match(out.errors.join(' '), why, JSON.stringify(r));
  }
});

// ---- "needs attention" rules and report-card remarks ----
const ins = require('../utils/studentInsights');
const NOW = new Date('2027-03-31T10:00:00Z');
const dayAgo = (n) => new Date(NOW.getTime() - n * 86400000);
const sc = (pct, daysAgo) => ({ score: pct, percentage: pct, createdAt: dayAgo(daysAgo) });
function sheetsFor(studentId, presentRecent, absentRecent, presentEarlier, absentEarlier) {
  const out = []; let d = 1;
  const add = (n, status, base) => { for (let i = 0; i < n; i++) out.push({ batch: 'b', date: dayAgo(base + d++ % 25), records: [{ studentId, status }] }); };
  add(presentRecent, 'P', 0); add(absentRecent, 'A', 0); add(presentEarlier, 'P', 31); add(absentEarlier, 'A', 31);
  return out;
}

test('marks trend: a drop of 8+ points over the last three tests is falling', () => {
  const m = ins.marksTrend([sc(80, 60), sc(78, 50), sc(82, 40), sc(60, 30), sc(58, 20), sc(62, 10)]);
  assert.equal(m.falling, true); assert.equal(m.recentAvg, 60); assert.equal(m.earlierAvg, 80);
  assert.equal(ins.marksTrend([sc(70, 30), sc(72, 20), sc(71, 10), sc(70, 5)]).falling, false);
});

test('absent rows and too few tests never raise a flag', () => {
  const m = ins.marksTrend([{ score: null, percentage: 0, createdAt: dayAgo(5) }, sc(30, 4)]);
  assert.equal(m.falling, false); assert.equal(m.low, false);
});

test('at-risk needs both marks and attendance to be weak or falling', () => {
  const st = { studentId: 'S1', studentName: 'A', batch: 'b', isActive: true };
  const bad = [sc(80, 80), sc(75, 70), sc(78, 60), sc(55, 20), sc(50, 10), sc(52, 5)];
  const slipping = sheetsFor('S1', 10, 8, 18, 2);   // 56% now, 90% before
  const steady = sheetsFor('S1', 18, 1, 18, 1);
  const r1 = ins.findAtRisk([st], bad.map(x => ({ ...x, studentId: 'S1', batch: 'b' })), slipping, NOW);
  assert.equal(r1.length, 1); assert.equal(r1[0].level, 'at-risk');
  const r2 = ins.findAtRisk([st], bad.map(x => ({ ...x, studentId: 'S1', batch: 'b' })), steady, NOW);
  assert.equal(r2[0].level, 'watch');           // marks falling, attendance fine
  const fine = [sc(70, 60), sc(72, 50), sc(71, 40), sc(73, 30), sc(72, 20), sc(74, 10)];
  assert.equal(ins.findAtRisk([st], fine.map(x => ({ ...x, studentId: 'S1', batch: 'b' })), steady, NOW).length, 0);
  assert.equal(ins.findAtRisk([{ ...st, isActive: false }], bad.map(x => ({ ...x, studentId: 'S1', batch: 'b' })), slipping, NOW).length, 0);
});

test('remark text: rule-based fallback is two sentences; AI output is cleaned or rejected', () => {
  const r = ins.ruleRemark({ recentAvg: 82, earlierAvg: 80, overallAvg: 81, falling: false }, { recentPct: 95, enough: true });
  assert.equal((r.match(/[.!?]/g) || []).length, 2);
  assert.equal(ins.cleanRemark('**Great work this term.** She is improving steadily and attends well.'), 'Great work this term. She is improving steadily and attends well.');
  assert.equal(ins.cleanRemark('<script>x</script>ok'), '');                 // not 1-3 real sentences
  assert.equal(ins.cleanRemark('One. Two. Three. Four.'), '');               // too many sentences
});

test('report card PDF prints a saved remark', async () => {
  const { drawStudentReport } = require('../utils/pdf/reportCardGenerator');
  const PDFDocument = require('pdfkit');
  const chunks = []; const doc = new PDFDocument({ size: 'A4', margin: 0 });
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => doc.on('end', r));
  await drawStudentReport(doc, { studentId: 'S1', studentName: 'Asha', mobileNo: '9999999999', batch: { name: '10A' }, points: 10, reportRemark: 'Steady progress this term. Keep revising every day.' },
    { recentFees: [], recentScores: [], presentDays: 10, absentDays: 2, attendancePercentage: '83.3', studentRank: 3 });
  doc.end(); await done;
  const pdf = Buffer.concat(chunks);
  assert.ok(pdf.length > 2000 && pdf.slice(0, 4).toString() === '%PDF');
});
