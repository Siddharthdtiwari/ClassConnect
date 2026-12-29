const express = require('express');
const router = express.Router();
const catchAsync = require('../utils/catchAsync');
const rateLimit = require("express-rate-limit");
const { ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, requireAdminOnly, redirectIfLoggedIn } = require("../middlewares/auth");
const { loadBatches } = require("../middlewares/batchContext");
const { upload } = require("../utils/upload");

// Controllers
const authController = require("../controllers/teacher/authController");
const batchController = require("../controllers/teacher/batchController");
const studentController = require("../controllers/teacher/studentController");
const attendanceController = require("../controllers/teacher/attendanceController");
const feeController = require("../controllers/teacher/feeController");
const testController = require("../controllers/teacher/testController");
const resourceController = require("../controllers/teacher/resourceController");
const reportsController = require("../controllers/teacher/reportsController");
const auditController = require("../controllers/teacher/auditController");
const syllabusController = require("../controllers/teacher/syllabusController");
const solutionController = require("../controllers/solutionController");
const financeController = require("../controllers/teacher/financeController");

const loginLimiter = rateLimit({
  skipSuccessfulRequests: true, // a centre behind one shared connection must not lock itself out by logging in
  store: new (require("../utils/mongoRateStore"))("teacher-login"),
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many login attempts, please try again after 15 minutes"
});

// Load context batches for all teacher routes (relies on req.viewingYear set in app.js)
router.use(loadBatches);

// Auth & Dashboard
// Hand-over from the React app: the app holds a token, but print sheets, PDFs and downloads are still produced by the
// website and need a normal login session. The app asks the API for a link that is valid for one minute, opens it here,
// and this turns it into a session for the same person. Only same-site /teacher/ paths are accepted as the destination.
router.get("/teacher/sso", ensureDBConnection, catchAsync(async (req, res) => {
  const jwt = require("jsonwebtoken");
  const Teacher = require("../models/Teacher");
  let payload;
  try { payload = jwt.verify(String(req.query.t || ""), process.env.SESSION_SECRET); } catch (e) { return res.status(401).send("This link has expired. Go back and try again."); }
  if (payload.purpose !== "sso") return res.status(401).send("Invalid link.");
  // A link works once: a second use (a replay from browser history or a log) is refused. Older links without an id still work.
  if (payload.jti) {
    try { await require("../models/SsoUse").create({ jti: String(payload.jti) }); } catch (e) { return res.status(401).send("This link has already been used. Go back and try again."); }
  }
  const teacher = await Teacher.findById(payload.id);
  if (!teacher || teacher.isActive === false) return res.status(401).send("Invalid link.");
  const next = /^\/teacher\/[A-Za-z0-9_\-\/.?=&%]*$/.test(payload.next || "") ? payload.next : "/teacher/dashboard";
  // A brand-new session (never reuse one that may belong to someone else), kept short: this is only for printing and downloads.
  req.session.regenerate((err) => {
    if (err) return res.status(500).send("Could not open this page. Try again.");
    req.session.userId = teacher._id;
    req.session.userName = teacher.teacherName;
    req.session.userIdString = teacher.teacherId;
    req.session.role = teacher.role || "teacher";
    if (/^\d{4}-\d{2}$/.test(payload.year || "")) req.session.academicYear = payload.year;
    req.session.cookie.maxAge = 2 * 60 * 60 * 1000;
    req.session.save(() => {
      if (req.query.json) return res.json({ csrf: req.csrfToken() });
      res.redirect(next);
    });
  });
}));
router.get("/teacher/login", ensureDBConnection, catchAsync(redirectIfLoggedIn("teacher")), catchAsync(authController.renderLogin));
router.post("/teacher/login", loginLimiter, ensureDBConnection, catchAsync(authController.processLogin));
router.get("/teacher/dashboard", ensureDBConnection, requireTeacherLogin, catchAsync(authController.renderDashboard));
router.get("/teacher/logout", catchAsync(authController.processLogout));

// Teacher Management
router.get("/teacher/add_teacher", ensureDBConnection, requireTeacherLogin, requireAdminOnly, catchAsync(authController.renderAddTeacher));
router.post("/teacher/add_teacher", ensureDBConnection, requireTeacherLogin, requireAdminOnly, catchAsync(authController.processAddTeacher));
router.get("/teacher/edit_teacher/:id", ensureDBConnection, requireTeacherLogin, requireAdminOnly, catchAsync(authController.renderEditTeacher));
router.post("/teacher/edit_teacher/:id", ensureDBConnection, requireTeacherLogin, requireAdminOnly, catchAsync(authController.processEditTeacher));

// Batch Management
router.get("/teacher/manage_batches", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(batchController.renderManageBatches));
router.get("/teacher/add_batch", (req, res) => res.redirect("/teacher/manage_batches"));
router.post("/teacher/add_batch", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(batchController.processAddBatch));
router.get("/teacher/edit_batch/:id", (req, res) => res.redirect("/teacher/manage_batches"));
router.post("/teacher/edit_batch/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(batchController.processEditBatch));

// Student Management
router.get("/teacher/manage_students", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.renderManageStudents));
router.get("/teacher/print_student_directory", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.printStudentDirectory));
router.get("/teacher/add_student", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.renderAddStudent));
router.post("/teacher/add_student", ensureDBConnection, requireTeacherLogin, upload.single("profilePhoto"), catchAsync(studentController.processAddStudent));
router.get("/teacher/edit_profile/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(studentController.renderEditProfile));
router.post("/teacher/edit_profile/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, upload.single("profilePhoto"), catchAsync(studentController.processEditProfile));
// Report-card remark: AI draft (numbers only, teacher edits and saves) - limited to protect the AI quota.
const remarkLimiter = require("express-rate-limit")({
  store: new (require("../utils/mongoRateStore"))("remark-draft"),
  windowMs: 60 * 60 * 1000,
  max: 40,
  keyGenerator: (req) => String(req.session && req.session.userId || "anon"),
  validate: { keyGeneratorIpFallback: false },
  message: { success: false, message: "Too many drafts this hour. Please try again later." },
});
router.post("/teacher/student/:id/remark/draft", ensureDBConnection, requireTeacherLogin, remarkLimiter, catchAsync(studentController.draftRemark));
router.post("/teacher/student/:id/remark", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.saveRemark));
router.get("/teacher/view_profile/:id", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.renderViewProfile));
router.get("/teacher/bulk_add_students", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.renderBulkAddStudents));
router.post("/teacher/bulk_student_status", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, express.json({ limit: '1mb' }), catchAsync(studentController.processBulkStudentStatus));
router.post("/teacher/toggle_active/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(studentController.toggleActiveStatus));
router.post("/teacher/bulk_save_students", ensureDBConnection, requireTeacherLogin, express.json({ limit: '10mb' }), catchAsync(studentController.processBulkSaveStudents));
router.get("/teacher/bulk_student_reports", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.generateBulkStudentReports));
router.get("/teacher/student_report/:id", ensureDBConnection, requireTeacherLogin, catchAsync(studentController.generateStudentReport));

// Attendance Management
router.get("/teacher/manage_attendance", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.renderManageAttendance));
router.post("/teacher/manage_attendance", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.processManageAttendance));
router.post("/teacher/send_attendance_emails", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.sendMonthlyAttendanceEmails));
router.get("/teacher/detailed_attendance", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.renderDetailedAttendance));
router.get("/teacher/download_attendance_ledger", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.downloadAttendanceLedger));
router.get("/teacher/defaulters/:year/:month", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.renderDefaulters));
router.get("/teacher/defaulters/download/:year/:month", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.downloadDefaulters));
router.get("/teacher/bulk_attendance", ensureDBConnection, requireTeacherLogin, catchAsync(attendanceController.renderBulkAttendance));
router.post("/teacher/bulk_save_attendance", ensureDBConnection, requireTeacherLogin, express.json({ limit: '10mb' }), catchAsync(attendanceController.processBulkSaveAttendance));


// Fee Management
router.get("/teacher/manage_fees", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.renderManageFees));
router.post("/teacher/manage_fees/delete/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.deleteFee));
router.post("/teacher/add_fees", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.processAddFees));
router.post("/teacher/fee_month_na", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, express.json({ limit: '10mb' }), catchAsync(feeController.setMonthApplicability));
router.get("/teacher/revenue_report", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.renderRevenueReport));
router.get("/teacher/fee_defaulters", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.renderFeeDefaulters));
router.get("/teacher/fee_defaulters/download", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.downloadFeeDefaulters));
router.post("/teacher/fee_defaulters/remind", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.sendFeeReminderEmail));
router.get("/teacher/bulk_fees", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.renderBulkFees));
router.post("/teacher/bulk_save", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, express.json({ limit: '10mb' }), catchAsync(feeController.processBulkSave));
router.get("/teacher/print_fee_sheet", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(feeController.downloadFeeCollectionSheet));
router.get("/teacher/fee_summary/:id", ensureDBConnection, requireTeacherLogin, catchAsync(feeController.downloadFeeSummaryTeacher));

// Test Management & Scores & Timetable
router.get("/teacher/manage_tests", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderManageTests));
router.get("/teacher/generate_paper", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderGeneratePaper));
router.post("/teacher/add_test", ensureDBConnection, requireTeacherLogin, upload.single("questionPaperFile"), catchAsync(testController.processAddTest));
router.get("/teacher/bulk_tests", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderBulkTests));
router.post("/teacher/bulk_create_tests", ensureDBConnection, requireTeacherLogin, express.json({ limit: '1mb' }), catchAsync(testController.processBulkCreateTests));
router.post("/teacher/bulk_update_tests", ensureDBConnection, requireTeacherLogin, express.json({ limit: '1mb' }), catchAsync(testController.processBulkUpdateTests));
router.get("/api/scores/matrix/:batchId", ensureDBConnection, requireTeacherLogin, catchAsync(testController.apiScoreMatrix));
router.get("/teacher/bulk_marks", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderBulkMarks));
router.post("/teacher/bulk_delete_tests", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, express.json({ limit: '1mb' }), catchAsync(testController.processBulkDeleteTests));
router.post("/teacher/delete_test/:id", ensureDBConnection, requireTeacherLogin, catchAsync(testController.processDeleteTest));
router.post("/teacher/edit_test/:id", ensureDBConnection, requireTeacherLogin, upload.single("questionPaperFile"), catchAsync(testController.processEditTest));
router.get("/teacher/manage_score", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderManageScore));

router.get("/api/tests/:batchId", ensureDBConnection, requireTeacherLogin, catchAsync(testController.apiGetTests));
router.get("/api/scores/:batchId/:testId", ensureDBConnection, requireTeacherLogin, catchAsync(testController.apiGetScores));
router.post("/api/scores/notify", ensureDBConnection, requireTeacherLogin, catchAsync(testController.notifyScores));
router.post("/api/scores/save", ensureDBConnection, requireTeacherLogin, catchAsync(testController.apiSaveScores));
router.post("/api/ai/generate_paper", ensureDBConnection, requireTeacherLogin, catchAsync(testController.generatePaperAI));
// API & Print routes for Consolidated Scores
router.get("/api/scores/consolidated_classwise", ensureDBConnection, requireTeacherLogin, catchAsync(testController.apiConsolidatedScores));
router.get("/teacher/scores/print", ensureDBConnection, requireTeacherLogin, catchAsync(testController.printConsolidatedScores));
router.get("/teacher/leaderboard", ensureDBConnection, requireTeacherLogin, catchAsync(require("../controllers/teacher/leaderboardController").renderLeaderboard));
router.get("/teacher/timetable", ensureDBConnection, requireTeacherLogin, catchAsync(testController.renderTimetable));
router.post("/teacher/timetable/bulk", ensureDBConnection, requireTeacherLogin, catchAsync(testController.processTimetableBulk));
router.post("/teacher/timetable/edit/:id", ensureDBConnection, requireTeacherLogin, catchAsync(testController.processTimetableEdit));
router.post("/teacher/timetable/delete/:id", ensureDBConnection, requireTeacherLogin, catchAsync(testController.processTimetableDelete));

// Syllabus Tracker
router.get("/teacher/syllabus", ensureDBConnection, requireTeacherLogin, catchAsync(syllabusController.renderTracker));
router.post("/api/syllabus/update", ensureDBConnection, requireTeacherLogin, express.json({ limit: '10mb' }), catchAsync(syllabusController.updateChapterStatus));
router.post("/api/syllabus/update_count", ensureDBConnection, requireTeacherLogin, express.json({ limit: '10mb' }), catchAsync(syllabusController.updateChapterCount));

// Resource Management (Study Materials)
router.get("/teacher/study_material", ensureDBConnection, requireTeacherLogin, catchAsync(resourceController.renderStudyMaterial));
router.post("/teacher/study_material", ensureDBConnection, requireTeacherLogin, upload.single("file"), catchAsync(resourceController.processStudyMaterialUpload));
// Static API routes MUST come before :id param routes
router.post("/api/materials/repost-single/:id", ensureDBConnection, requireTeacherLogin, catchAsync(resourceController.repostSingleMaterial));
router.post("/api/materials/repost-multiple", ensureDBConnection, requireTeacherLogin, catchAsync(resourceController.repostMultipleMaterials));
router.put("/api/materials/:id", ensureDBConnection, requireTeacherLogin, upload.single("file"), catchAsync(resourceController.processStudyMaterialUpdate));
router.delete("/api/materials/:id", ensureDBConnection, requireTeacherLogin, catchAsync(resourceController.processStudyMaterialDelete));

// Reports Hub
router.get("/teacher/reports", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(reportsController.renderReports));
router.get("/teacher/reports/audit", ensureDBConnection, requireTeacherLogin, requireAdminOnly, catchAsync(auditController.renderAuditTrail));

// Solutions
router.get("/teacher/solutions", ensureDBConnection, requireTeacherLogin, catchAsync(solutionController.renderSolutions));
router.get("/teacher/view_solution/:id", ensureDBConnection, requireTeacherLogin, catchAsync(solutionController.renderViewSolution));

// Finance Management (Admin Only)
router.get("/teacher/finance", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(financeController.renderFinance));
router.get("/teacher/salaries", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(financeController.renderSalaries));
router.get("/teacher/my-salary", ensureDBConnection, requireTeacherLogin, catchAsync(financeController.renderMySalary));
router.get("/teacher/download-salary-slip", ensureDBConnection, requireTeacherLogin, catchAsync(financeController.downloadSalarySlip));
router.post("/teacher/finance/add", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(financeController.addTransaction));
router.post("/teacher/finance/delete/:id", ensureDBConnection, requireTeacherLogin, requireAdminOrOwner, catchAsync(financeController.deleteTransaction));

module.exports = router;
