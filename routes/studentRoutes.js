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
router.get("/student/login", ensureDBConnection, catchAsync(redirectIfLoggedIn("student")), catchAsync(authController.renderLogin));
router.post("/student/login", loginLimiter, ensureDBConnection, catchAsync(authController.processLogin));
router.get("/student/logout", catchAsync(authController.processLogout));

// Dashboard & Reports
router.get("/student/dashboard", ensureDBConnection, requireStudentLogin, catchAsync(dashboardController.renderDashboard));
router.get("/student/report", ensureDBConnection, requireStudentLogin, catchAsync(dashboardController.generateReport));

// Profile
router.get("/student/profile", ensureDBConnection, requireStudentLogin, catchAsync(dashboardController.renderDashboard));
router.get("/student/view_profile", ensureDBConnection, requireStudentLogin, catchAsync(dashboardController.renderDashboard));
router.get("/student/edit_profile", ensureDBConnection, requireStudentLogin, catchAsync(profileController.renderEditProfile));
router.post("/student/edit_profile", ensureDBConnection, requireStudentLogin, upload.single("profilePhoto"), catchAsync(profileController.processEditProfile));

// Attendance
router.get("/student/attendance", ensureDBConnection, requireStudentLogin, catchAsync(attendanceController.renderAttendance));

// Test Scores
router.get("/student/test_score", ensureDBConnection, requireStudentLogin, catchAsync(testController.renderTestScore));
router.get("/student/take_test", ensureDBConnection, requireStudentLogin, catchAsync(testController.renderTakeTest));

// Fees
router.get("/student/fee_payment", ensureDBConnection, requireStudentLogin, catchAsync(feeController.renderFeePayment));
router.get("/student/fee_summary", ensureDBConnection, requireStudentLogin, catchAsync(feeController.downloadFeeSummary));
router.post("/create-order", ensureDBConnection, requireStudentLogin, catchAsync(feeController.createOrder));
router.post("/verify-payment", ensureDBConnection, requireStudentLogin, catchAsync(feeController.verifyPayment));

// Content & Timetable
router.get("/student/content", ensureDBConnection, requireStudentLogin, catchAsync(contentController.renderContent));
router.get("/student/timetable", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.renderTimetable));
router.post("/student/timetable/bulk", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableBulk));
router.post("/student/timetable/edit/:id", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableEdit));
router.post("/student/timetable/delete/:id", ensureDBConnection, requireStudentLogin, catchAsync(timetableController.processTimetableDelete));
router.post("/api/student/timetable/ocr", ensureDBConnection, requireStudentLogin, upload.single("timetableImage"), catchAsync(timetableController.processTimetableOCR));

// Leaderboard
router.get("/student/leader_board", ensureDBConnection, requireStudentLogin, catchAsync(leaderboardController.renderLeaderboard));

// Syllabus Tracker (read-only)
router.get("/student/syllabus", ensureDBConnection, requireStudentLogin, catchAsync(syllabusController.renderTracker));
router.post("/api/student-syllabus/update", ensureDBConnection, requireStudentLogin, express.json({ limit: '10mb' }), catchAsync(syllabusController.updateChapterStatus));

// Solutions
router.get("/student/solutions", ensureDBConnection, requireStudentLogin, catchAsync(solutionController.renderSolutions));
router.get("/student/view_solution/:id", ensureDBConnection, requireStudentLogin, catchAsync(solutionController.renderViewSolution));

module.exports = router;
