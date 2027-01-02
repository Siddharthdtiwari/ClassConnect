const express = require('express');
const router = express.Router();
const catchAsync = require('../utils/catchAsync');

const { ensureDBConnection, requireStudentLogin, redirectIfLoggedIn } = require("../middlewares/auth");
const { upload } = require("../utils/upload");
const rateLimit = require("express-rate-limit");

const authController = require("../controllers/student/authController");
const dashboardController = require("../controllers/student/dashboardController");
const profileController = require("../controllers/student/profileController");
const attendanceController = require("../controllers/student/attendanceController");
const testController = require("../controllers/student/testController");
const feeController = require("../controllers/student/feeController");
const contentController = require("../controllers/student/contentController");
const timetableController = require("../controllers/student/timetableController");
const leaderboardController = require("../controllers/student/leaderboardController");
const syllabusController = require("../controllers/student/syllabusController");
const solutionController = require("../controllers/solutionController");

const loginLimiter = rateLimit({
  skipSuccessfulRequests: true, // a centre behind one shared connection must not lock itself out by logging in
  store: new (require("../utils/mongoRateStore"))("student-login"),
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many login attempts, please try again after 15 minutes"
});

// Authentication
// Hand-over from the React app (see GET /teacher/sso): turns a one-minute link into a normal web session so that
// receipts, fee summaries and report cards produced by the website can be opened from the app.
router.get("/student/sso", ensureDBConnection, catchAsync(async (req, res) => {
  const jwt = require("jsonwebtoken");
  const User = require("../models/User");
  let payload;
  try { payload = require("../utils/jwtSecret").verify(String(req.query.t || "")); } catch (e) { return res.status(401).send("This link has expired. Go back and try again."); }
  if (payload.purpose !== "sso-student") return res.status(401).send("Invalid link.");
  // A link works once: a second use (a replay from browser history or a log) is refused. Older links without an id still work.
  if (payload.jti) {
    try { await require("../models/SsoUse").create({ jti: String(payload.jti) }); } catch (e) { return res.status(401).send("This link has already been used. Go back and try again."); }
  }
  const student = await User.findById(payload.id).select("+password");
  if (!student) return res.status(401).send("Invalid link.");
  const next = /^\/student\/[A-Za-z0-9_\-\/.?=&%]*$/.test(payload.next || "") ? payload.next : "/student/dashboard";
  req.session.regenerate((err) => {
    if (err) return res.status(500).send("Could not open this page. Try again.");
    req.session.userId = student._id;
    req.session.pv = require("../utils/tokenVersion").pwVersion(student);
    req.session.userName = student.studentName;
    req.session.userIdString = student.studentId;
    req.session.role = "student";
    req.session.cookie.maxAge = 2 * 60 * 60 * 1000;
    req.session.save(() => {
      if (req.query.json) return res.json({ csrf: req.csrfToken() });
      res.redirect(next);
    });
  });
}));
router.get("/student/login", ensureDBConnection, catchAsync(redirectIfLoggedIn("student")), catchAsync(authController.renderLogin));
router.post("/student/login", loginLimiter, ensureDBConnection, catchAsync(authController.processLogin));
router.get("/student/logout", catchAsync(authController.processLogout));

// Dashboard & Reports
router.get("/student/report", ensureDBConnection, requireStudentLogin, catchAsync(dashboardController.generateReport));

// Profile
router.post("/student/edit_profile", ensureDBConnection, requireStudentLogin, upload.single("profilePhoto"), catchAsync(profileController.processEditProfile));

// Attendance

// Test Scores

// Fees
router.get("/student/fee_summary", ensureDBConnection, requireStudentLogin, catchAsync(feeController.downloadFeeSummary));
router.post("/create-order", ensureDBConnection, requireStudentLogin, catchAsync(feeController.createOrder));
router.post("/verify-payment", ensureDBConnection, requireStudentLogin, catchAsync(feeController.verifyPayment));

// Content & Timetable
router.post("/student/timetable/bulk", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableBulk));
router.post("/student/timetable/edit/:id", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableEdit));
router.post("/student/timetable/delete/:id", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableDelete));
router.post("/api/student/timetable/ocr", ensureDBConnection, requireStudentLogin, upload.single("timetableImage"), catchAsync(timetableController.processTimetableOCR));

// Leaderboard

// Syllabus Tracker (read-only)
router.post("/api/student-syllabus/update", ensureDBConnection, requireStudentLogin, express.json({ limit: '10mb' }), catchAsync(syllabusController.updateChapterStatus));

// Solutions
router.get("/student/view_solution/:id", ensureDBConnection, requireStudentLogin, catchAsync(solutionController.renderViewSolution));

module.exports = router;
