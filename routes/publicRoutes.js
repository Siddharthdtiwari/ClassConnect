const express = require('express');
const { istNow } = require("../utils/istDate");
const router = express.Router();
const mongoose = require('mongoose');

const Fee = require('../models/Fee');
const User = require('../models/User');
const Batch = require('../models/Batch');
const Score = require('../models/Score');
const Attendance = require('../models/Attendance');
const Test = require('../models/Test');

const { generateReceiptPDF } = require('../utils/pdf/receiptGenerator');
const { generateFeeSummaryPDF } = require('../utils/pdf/feeSummaryGenerator');
const { generateStudentReportPDF } = require('../utils/pdf/reportCardGenerator');
const { verifySignature } = require('../utils/hashUtils');
const { renderError } = require("../utils/renderError");
const { ensureDBConnection } = require("../middlewares/auth");

// Link previews. When someone shares one of these links in WhatsApp, Telegram, Facebook and so on, the app that
// builds the preview card fetches it first. A receipt or report is a PDF, so there is no page to read a title or
// picture from. Those preview bots get a tiny page with generic Tuition Hub text and the logo image instead.
// It holds no student, fee or marks details, and a real person opening the link gets the normal PDF or page.
const PREVIEW_BOT = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|SkypeUriPreview|Applebot|Googlebot|bingbot|Pinterest|vkShare|Signal/i;
const PREVIEW_COPY = [
  [/^\/public\/receipt\//, "Fee receipt", "Fee payment receipt from Tuition Hub, Marol, Andheri East. Tap to open the PDF."],
  [/^\/public\/fee-summary\//, "Fee summary", "Fee summary from Tuition Hub, Marol, Andheri East. Tap to open the PDF."],
  [/^\/public\/report\//, "Student report card", "Progress report from Tuition Hub, Marol, Andheri East. Tap to open the PDF."],
  [/^\/public\/test\//, "Question paper", "Class test question paper from Tuition Hub, Marol, Andheri East."],
];
const escAttr = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]));
router.use((req, res, next) => {
  if (req.method !== "GET" || !PREVIEW_BOT.test(req.get("user-agent") || "")) return next();
  const hit = PREVIEW_COPY.find(([re]) => re.test(req.path));
  if (!hit) return next();
  const base = "https://tuitionhub.vercel.app";
  const title = hit[1] + " | Tuition Hub";
  const url = base + req.originalUrl.split("?")[0];
  const image = base + "/images/og/home.jpg";
  res.set("Cache-Control", "public, max-age=3600");
  res.type("html").send("<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>" + escAttr(title) + "</title>" +
    "<meta name=\"robots\" content=\"noindex\">" +
    "<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"Tuition Hub\">" +
    "<meta property=\"og:title\" content=\"" + escAttr(title) + "\"><meta property=\"og:description\" content=\"" + escAttr(hit[2]) + "\">" +
    "<meta property=\"og:url\" content=\"" + escAttr(url) + "\"><meta property=\"og:image\" content=\"" + image + "\">" +
    "<meta property=\"og:image:width\" content=\"1200\"><meta property=\"og:image:height\" content=\"630\">" +
    "<meta name=\"twitter:card\" content=\"summary_large_image\"><meta name=\"twitter:title\" content=\"" + escAttr(title) + "\">" +
    "<meta name=\"twitter:image\" content=\"" + image + "\"></head><body><p>" + escAttr(hit[2]) + "</p></body></html>");
});

// Every other route file in this app guards against a cold/dropped MongoDB
// connection on Vercel's serverless deployment -- this one, being the only
// unauthenticated/external-facing set of routes (WhatsApp/email links clicked
// by parents), was missing it, which produced a real "works once, 500s on
// retry" bug whenever a request landed on a cold container.
router.use(ensureDBConnection);

// Public route to view fee receipt PDF
router.get('/public/receipt/:feeId', async (req, res) => {
  try {
    const feeId = req.params.feeId;
    if (!mongoose.Types.ObjectId.isValid(feeId)) {
      return renderError(req, res, 404, 'Invalid Receipt ID');
    }

    const fee = await Fee.findById(feeId).populate('batch');
    if (!fee) return renderError(req, res, 404, 'Receipt not found');
    if (fee.status !== 'Paid') return renderError(req, res, 400, 'Receipt not available for unpaid fees');

    // studentId only uniquely identifies a student together with batch, so prefer the
    // fee's own batch first. If that fails (e.g. the student was later moved to a
    // different batch), fee.userRef — where present — points at the exact student
    // unambiguously; only fall back to a bare studentId lookup for older records
    // that predate userRef, where a same-studentId collision is possible.
    let student = await User.findOne({ studentId: fee.studentId, batch: fee.batch._id }).populate('batch');
    if (!student && fee.userRef) {
      student = await User.findById(fee.userRef).populate('batch');
    }
    if (!student) {
      student = await User.findOne({ studentId: fee.studentId }).populate('batch');
    }
    if (!student) return renderError(req, res, 404, 'Student not found');

    // Generate inline PDF
    await generateReceiptPDF(fee, student, res, 'inline');
  } catch (err) {
    console.error('Error serving public receipt:', err);
    renderError(req, res, 500, 'Error generating receipt');
  }
});

// Public route to view fee summary PDF
router.get('/public/fee-summary/:studentId/:signature', async (req, res) => {
  try {
    const { studentId, signature } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return renderError(req, res, 404, 'Invalid Student ID');
    }
    if (!signature || !verifySignature(studentId, signature)) {
      console.warn(`Invalid or missing signature for fee summary ${studentId}`);
      return renderError(req, res, 403, 'Invalid or expired link');
    }

    const student = await User.findById(studentId).populate('batch');
    if (!student) return renderError(req, res, 404, 'Student not found');

    const academicYear = student.batch ? student.batch.academicYear : '2025-26'; // Default fallback

    // Logic from feeController.js to compute feesByMonth and totalDue
    const { NA_STATUS, naMonthSet } = require('../utils/feeHelpers');
    const { ACADEMIC_MONTHS } = require('../utils/constants');
    // studentId is only unique per (studentId, batch) — a student who has been in
    // more than one batch (promoted, re-enrolled) can share their studentId string
    // with an unrelated student in another batch, so this has to be batch-scoped
    // at the query itself, not filtered afterward (naMonths below would otherwise
    // pick up N/A months belonging to a different batch entirely).
    const batchId = student.batch ? String(student.batch._id) : null;
    const studentFees = await Fee.find({ studentId: student.studentId, batch: batchId }).lean();
    const naMonths = naMonthSet(studentFees);

    // A month with no Fee record is only actually "Due" once its due date has passed —
    // the PDF generator (utils/pdf/feeSummaryGenerator.js) renders 'Due' in red and
    // anything else as a neutral "UPCOMING" badge, so this has to match its due-date
    // cutoff exactly or overdue months quietly show as upcoming instead of red.
    const calendarToAcademic = { 4: 0, 5: 1, 6: 2, 7: 3, 8: 4, 9: 5, 10: 6, 11: 7, 0: 8, 1: 9, 2: 10, 3: 11 };
    const FEE_DUE_DAY = 10;
    const now = istNow();
    const currentAcademicIndex = calendarToAcademic[now.getMonth()];
    const monthsElapsed = now.getDate() >= FEE_DUE_DAY ? currentAcademicIndex + 1 : currentAcademicIndex;

    let totalDue = 0;
    const feesByMonth = [];
    const monthlyFee = Number(student.monthlyFee) || 0;

    for (let idx = 0; idx < ACADEMIC_MONTHS.length; idx++) {
      const month = ACADEMIC_MONTHS[idx];
      if (naMonths.has(month)) {
        feesByMonth.push({ month, amount: 0, status: 'N/A', reason: NA_STATUS });
        continue;
      }

      const feeRecord = studentFees.find(f => f.month === month);
      if (feeRecord) {
        if (feeRecord.status === 'Unpaid') {
          totalDue += Number(feeRecord.amount || monthlyFee);
        }
        feesByMonth.push({
          month,
          amount: Number(feeRecord.amount || monthlyFee),
          status: feeRecord.status || 'Paid',
          datePaid: feeRecord.datePaid,
          year: feeRecord.year,
          receiptNo: feeRecord.receiptNo
        });
      } else if (idx < monthsElapsed) {
        totalDue += monthlyFee;
        feesByMonth.push({
          month,
          amount: monthlyFee,
          status: 'Due'
        });
      } else {
        feesByMonth.push({
          month,
          amount: monthlyFee,
          status: 'Upcoming'
        });
      }
    }

    // Generate inline PDF
    await generateFeeSummaryPDF(student, feesByMonth, totalDue, res, 'inline');
  } catch (err) {
    console.error('Error serving public fee summary:', err);
    renderError(req, res, 500, 'Error generating fee summary');
  }
});

// Public route to view / download student performance report PDF
const handleStudentReport = async (req, res) => {
  try {
    const { studentId, signature } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return renderError(req, res, 404, 'Invalid Student ID');
    }

    if (!signature || !verifySignature(studentId, signature)) {
      console.warn(`Invalid or missing signature for student report ${studentId}`);
      return renderError(req, res, 403, 'Invalid or expired link');
    }

    const student = await User.findById(studentId).populate('batch').lean();
    if (!student) return renderError(req, res, 404, 'Student not found');

    const sId = student.studentId;
    const batchId = student.batch ? student.batch._id : null;

    // studentId only uniquely identifies a student together with batch (see the
    // fee-summary route above for why) — every one of these has to be scoped by
    // batchId or a student sharing this studentId string in another batch could
    // leak their fees/scores/attendance into this report.
    const { NA_STATUS } = require('../utils/feeHelpers');
    const recentFees = await Fee.find({ studentId: sId, batch: batchId, status: { $in: ["Paid", NA_STATUS] } })
      .sort({ datePaid: 1 })
      .lean();

    const recentScores = await Score.find({ studentId: sId, batch: batchId })
      .populate("testId", "subject topic testDate")
      .sort({ createdAt: 1 })
      .lean();

    const allAttendanceRecords = await Attendance.find({
      "records.studentId": sId,
      batch: batchId
    }).lean();

    let presentDays = 0, absentDays = 0, totalDays = 0;
    allAttendanceRecords.forEach((dayRecord) => {
      totalDays++;
      const record = dayRecord.records.find((r) => r.studentId === sId);
      if (record && record.status === "P") presentDays++;
      if (record && record.status === "A") absentDays++;
    });

    const attendancePercentage = (presentDays + absentDays) > 0 ? ((presentDays / (presentDays + absentDays)) * 100).toFixed(1) : 0;

    const studentRank = batchId ? await require('../utils/rank').yearRank(student) : "-";

    await generateStudentReportPDF(
      student,
      {
        recentFees,
        recentScores,
        attendancePercentage,
        presentDays,
        absentDays,
        totalDays,
        studentRank,
      },
      res,
      'inline'
    );
  } catch (err) {
    console.error('Error generating public student report:', err);
    if (!res.headersSent) {
      renderError(req, res, 500, 'Error generating student report');
    }
  }
};

router.get('/public/report/:studentId/:signature', handleStudentReport);

// Public route to view test question paper
const handlePublicTest = async (req, res) => {
  try {
    const { testId, signature } = req.params;
    if (!mongoose.Types.ObjectId.isValid(testId)) {
      return renderError(req, res, 404, 'Invalid Test ID');
    }

    if (!signature || !verifySignature(testId, signature)) {
      console.warn(`Invalid or missing signature for test paper ${testId}`);
      return renderError(req, res, 403, 'Invalid or expired link');
    }

    const test = await Test.findById(testId).populate('batch').lean();
    if (!test || (!test.htmlContent && !test.questionPaper)) {
      return renderError(req, res, 404, 'Question paper not found for this test.');
    }

    const lock = require('../utils/paperLock');
    if (lock.isLocked(test) && !lock.isStaffSig(testId, req.query.s)) {
      return renderError(req, res, 403, `This question paper opens on ${lock.istText(test.paperUnlockAt)} (IST). Please come back then.`);
    }

    return res.render('teacher/view_paper', { test });
  } catch (err) {
    console.error('Error serving public test:', err);
    renderError(req, res, 500, 'Error loading test paper');
  }
};

router.get('/public/test/:testId/:signature', handlePublicTest);

module.exports = router;
