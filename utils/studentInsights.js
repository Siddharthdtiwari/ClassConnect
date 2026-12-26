const axios = require("axios");

/**
 * Simple, explainable rules for "who needs attention", and a two-line report-card remark.
 * Everything here is deterministic except aiRemark(), which only ever receives numbers (never a
 * name, ID, phone number or email) and always falls back to the rule-based text.
 */

const TREND = {
  testsPerWindow: 3,      // compare the last 3 tests with the 3 before them
  minTestsEachSide: 2,    // need at least this many on both sides to call a trend
  marksDropPoints: 8,     // average fell by 8+ percentage points
  lowMarksAvg: 40,        // or the recent average is below 40%
  windowDays: 30,         // attendance: last 30 days vs the 30 before
  minDaysEachSide: 5,
  attendanceDropPoints: 10,
  lowAttendance: 75,
};

const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const round = (n) => (n === null || n === undefined ? null : Math.round(n));

/** scores: [{ percentage, score, createdAt }] for one student (absent rows have score null). */
function marksTrend(scores) {
  const marks = scores
    .filter((s) => s.score !== null && s.score !== undefined && Number.isFinite(Number(s.percentage)))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map((s) => Number(s.percentage));
  const n = TREND.testsPerWindow;
  const recent = marks.slice(-n);
  const earlier = marks.slice(-2 * n, -n);
  const out = { tests: marks.length, recentAvg: round(avg(recent)), earlierAvg: round(avg(earlier)), overallAvg: round(avg(marks)), falling: false, low: false, enough: false };
  if (recent.length >= TREND.minTestsEachSide && earlier.length >= TREND.minTestsEachSide) {
    out.enough = true;
    out.falling = avg(earlier) - avg(recent) >= TREND.marksDropPoints;
  }
  if (recent.length >= TREND.minTestsEachSide) out.low = avg(recent) < TREND.lowMarksAvg;
  if (out.low && !out.enough) out.enough = true;
  return out;
}

/** sheets: attendance documents [{ date, records:[{studentId,status}] }] for the student's batch. */
function attendanceTrend(sheets, studentId, now = new Date()) {
  const day = 24 * 60 * 60 * 1000;
  const w = TREND.windowDays * day;
  const pct = (list) => {
    const p = list.filter((s) => s === "P").length;
    const a = list.filter((s) => s === "A").length;
    return p + a > 0 ? (p / (p + a)) * 100 : null;
  };
  const recent = [], earlier = [];
  for (const sheet of sheets) {
    const rec = (sheet.records || []).find((r) => r.studentId === studentId);
    if (!rec) continue;
    const age = now - new Date(sheet.date);
    if (age < 0) continue;
    if (age <= w) recent.push(rec.status);
    else if (age <= 2 * w) earlier.push(rec.status);
  }
  const r = pct(recent), e = pct(earlier);
  const days = (l) => l.filter((s) => s === "P" || s === "A").length;
  const out = { recentPct: round(r), earlierPct: round(e), recentDays: days(recent), enough: false, falling: false, low: false };
  if (days(recent) >= TREND.minDaysEachSide) {
    out.low = r < TREND.lowAttendance;
    out.enough = true;
    if (days(earlier) >= TREND.minDaysEachSide && e !== null) out.falling = e - r >= TREND.attendanceDropPoints;
  }
  return out;
}

function assess(marks, attendance) {
  const marksBad = marks.falling || marks.low;
  const attBad = attendance.falling || attendance.low;
  // Both going the wrong way is the early-warning case; one alone is worth watching.
  let level = "ok";
  if ((marks.falling || marks.low) && (attendance.falling || attendance.low) && (marks.falling || attendance.falling)) level = "at-risk";
  else if (marksBad || attBad) level = "watch";
  const reasons = [];
  if (marks.falling) reasons.push(`Last ${Math.min(TREND.testsPerWindow, marks.tests)} tests average ${marks.recentAvg}%, down from ${marks.earlierAvg}%.`);
  else if (marks.low) reasons.push(`Recent tests average ${marks.recentAvg}%.`);
  if (attendance.falling) reasons.push(`Attendance ${attendance.recentPct}% over the last ${TREND.windowDays} days, down from ${attendance.earlierPct}%.`);
  else if (attendance.low) reasons.push(`Attendance is ${attendance.recentPct}% over the last ${TREND.windowDays} days.`);
  return { level, reasons, marks, attendance };
}

/**
 * students: lean User docs; scores: all Score rows of those batches; sheets: attendance docs of those
 * batches for the last 60 days. Returns the students who are "at-risk" or "watch", worst first.
 */
function findAtRisk(students, scores, sheets, now = new Date()) {
  const scoresBy = new Map();
  for (const s of scores) {
    const k = `${s.studentId}|${s.batch}`;
    if (!scoresBy.has(k)) scoresBy.set(k, []);
    scoresBy.get(k).push(s);
  }
  const sheetsBy = new Map();
  for (const sh of sheets) {
    const k = String(sh.batch);
    if (!sheetsBy.has(k)) sheetsBy.set(k, []);
    sheetsBy.get(k).push(sh);
  }
  const out = [];
  for (const st of students) {
    if (st.isActive === false) continue;
    const m = marksTrend(scoresBy.get(`${st.studentId}|${st.batch._id || st.batch}`) || []);
    const a = attendanceTrend(sheetsBy.get(String(st.batch._id || st.batch)) || [], st.studentId, now);
    const r = assess(m, a);
    if (r.level !== "ok" && r.reasons.length) out.push({ student: st, ...r });
  }
  const rank = { "at-risk": 0, watch: 1 };
  out.sort((x, y) => rank[x.level] - rank[y.level] || (x.marks.recentAvg ?? 100) - (y.marks.recentAvg ?? 100));
  return out;
}

/** Two plain sentences from the numbers alone. Used when AI is off, slow or returns something odd. */
function ruleRemark(marks, attendance) {
  const parts = [];
  const m = marks.recentAvg ?? marks.overallAvg;
  if (m === null || m === undefined) {
    parts.push("There are not enough test results yet to comment on this student's progress.");
  } else if (marks.falling) {
    parts.push(`Recent test results (about ${m}%) are lower than before, and extra revision would help.`);
  } else if (marks.earlierAvg !== null && m - marks.earlierAvg >= TREND.marksDropPoints) {
    parts.push(`Test results have improved to about ${m}%, which is encouraging.`);
  } else if (m >= 75) {
    parts.push(`Test results are strong, averaging about ${m}%.`);
  } else if (m >= 50) {
    parts.push(`Test results are steady, averaging about ${m}%, with room to improve.`);
  } else {
    parts.push(`Test results (about ${m}%) need attention, and regular practice is recommended.`);
  }
  const att = attendance.recentPct;
  if (att === null || att === undefined || !attendance.enough) {
    parts.push("Regular attendance and daily revision will help the student do even better.");
  } else if (att >= 90) {
    parts.push(`Attendance is excellent at ${att}%.`);
  } else if (att >= TREND.lowAttendance) {
    parts.push(`Attendance is ${att}%; coming to every class will help further.`);
  } else {
    parts.push(`Attendance is ${att}%, and attending more regularly is important for progress.`);
  }
  return parts.join(" ");
}

function cleanRemark(text) {
  let t = String(text || "").replace(/<[^>]*>/g, " ").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();
  t = t.replace(/^["'\u201C]+|["'\u201D]+$/g, "").trim();
  const sentences = t.match(/[^.!?]+[.!?]+/g) || [];
  if (sentences.length < 1 || sentences.length > 3) return "";
  t = sentences.map((x) => x.trim()).join(" ");
  return t.length >= 20 && t.length <= 320 ? t : "";
}

/** Asks Gemini for the remark. Sends only numbers. Returns "" on any problem. */
async function aiRemark(marks, attendance) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return "";
  const facts = [
    `Average of the last ${TREND.testsPerWindow} tests: ${marks.recentAvg ?? "n/a"}%`,
    `Average of the ${TREND.testsPerWindow} tests before that: ${marks.earlierAvg ?? "n/a"}%`,
    `Number of tests so far: ${marks.tests}`,
    `Attendance over the last ${TREND.windowDays} days: ${attendance.recentPct ?? "n/a"}%`,
    `Attendance in the ${TREND.windowDays} days before: ${attendance.earlierPct ?? "n/a"}%`,
  ].join("\n");
  const prompt =
    "You write the teacher's remark on a school-age student's report card at a small coaching centre.\n" +
    "Write EXACTLY two sentences, warm, specific and honest, in plain English a parent understands.\n" +
    "Use only the facts below. Do not invent subjects, behaviour, names or promises. Do not mention that the facts are numbers or that an AI wrote this. No lists, no quotes, no emojis.\n\n" +
    facts;
  try {
    const resp = await axios.post(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
      { contents: [{ parts: [{ text: prompt }] }] },
      { headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, timeout: 8000 }
    );
    const text = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return cleanRemark(text);
  } catch (err) {
    console.error("Remark draft (AI) failed:", err.response ? JSON.stringify(err.response.data).slice(0, 200) : err.message);
    return "";
  }
}

module.exports = { marksTrend, attendanceTrend, assess, findAtRisk, ruleRemark, aiRemark, cleanRemark, TREND };
