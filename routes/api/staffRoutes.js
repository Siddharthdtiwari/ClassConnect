// JSON API for the React staff app (mounted at /api/v1/staff).
//
// It reuses the website's own controllers, so the React app and the EJS site cannot drift apart:
// the controller does the work exactly as before; here `res.render(view, data)` answers with the
// data as JSON, and `res.redirect()` (used after form posts) answers with the flash message.
const express = require('express');
const router = express.Router();
const catchAsync = require('../../utils/catchAsync');
const { requireTeacherApiLogin, requireAdminOrOwnerApi, requireAdminOnlyApi } = require('../../middlewares/apiAuth');
const { loadBatches } = require('../../middlewares/batchContext');
const { upload } = require('../../utils/upload');
const validate = require('../../middlewares/validate');
const { createBatchSchema, createStudentSchema, createTeacherSchema, createFeeSchema } = require('../../validations/teacherSchema');
const { calculateCurrentAcademicYear, getAvailableAcademicYears } = require('../../utils/academicYear');

const authController = require('../../controllers/teacher/authController');
const batchController = require('../../controllers/teacher/batchController');
const studentController = require('../../controllers/teacher/studentController');
const attendanceController = require('../../controllers/teacher/attendanceController');
const feeController = require('../../controllers/teacher/feeController');
const testController = require('../../controllers/teacher/testController');
const solutionController = require('../../controllers/solutionController');
const resourceController = require('../../controllers/teacher/resourceController');
const reportsController = require('../../controllers/teacher/reportsController');
const auditController = require('../../controllers/teacher/auditController');
const syllabusController = require('../../controllers/teacher/syllabusController');
const financeController = require('../../controllers/teacher/financeController');
const leaderboardController = require('../../controllers/teacher/leaderboardController');

router.use(require('../../utils/apiQuery'));
router.use(requireTeacherApiLogin);

// Makes a token-authenticated request look like a logged-in website request to the shared controllers.
router.use((req, res, next) => {
  const t = req.teacher;
  const current = calculateCurrentAcademicYear();
  const wanted = String(req.query.year || req.headers['x-academic-year'] || '');
  req.currentAcademicYear = current;
  req.viewingYear = /^\d{4}-\d{2}$/.test(wanted) ? wanted : current;
  req.isTeacher = true;
  // A plain object, never a stored session: nothing is saved and no cookie is issued.
  req.session = { userId: String(t._id), role: t.role || 'teacher', userName: t.teacherName, userIdString: t.teacherId, academicYear: req.viewingYear };
  res.locals = Object.assign(res.locals || {}, {
    teacher: t, userRole: t.role || 'teacher', viewingYear: req.viewingYear, currentAcademicYear: current,
    availableYears: getAvailableAcademicYears(5), isTeacher: true, isStudent: false,
  });
  res.render = (view, data, cb) => {
    // Controllers that stop early call renderError(), which renders an error page. For the app that must be plain JSON
    // with the same status code, or the message shows up as "[object Object]".
    if (typeof view === 'string' && view.startsWith('error/')) {
      const msg = (data && (data.safeMessage || data.title)) || 'Something went wrong. Please try again.';
      if (typeof cb === 'function') return cb(null, JSON.stringify({ success: false, message: msg }));
      return res.json({ success: false, message: msg });
    }
    // Same names the EJS templates got from res.locals, so a ported page reads its data the same way.
    const { userRole, viewingYear, currentAcademicYear, availableYears } = res.locals;
    // Public report links are signed with a server secret, so the signature is attached here.
    const sign = (arr) => Array.isArray(arr) && arr.forEach((o) => { if (o && o._id) o.sig = require('../../utils/hashUtils').signId(String(o._id)); });
    const signById = (arr) => Array.isArray(arr) && arr.forEach((o) => { if (o && o.id) o.sig = require('../../utils/hashUtils').signId(String(o.id)); });
    if (data) {
      sign(data.students); if (data.student) sign([data.student]);
      // Tests: public paper link signature + the staff signature that opens a locked paper.
      const signTests = (arr) => Array.isArray(arr) && arr.forEach((o, i) => { if (o && o._id) { const p = o.toObject ? o.toObject() : o; p.sig = require('../../utils/hashUtils').signId(String(p._id)); p.staffSig = require('../../utils/paperLock').staffSig(p._id); arr[i] = p; } });
      signTests(data.tests); if (data.byClass && typeof data.byClass === 'object') Object.values(data.byClass).forEach(signTests);
      // Fee defaulter rows carry the student id as `id` (fee reminder links to the signed public fee summary).
      signById(data.defaulters);
      // The website sanitised the saved paper HTML in the template; do it here so the app never receives raw HTML.
      if (data.editTest && typeof data.editTest.htmlContent === 'string') data.editTest = Object.assign({}, data.editTest.toObject ? data.editTest.toObject() : data.editTest, { htmlContent: require('../../utils/sanitizeHtml').sanitizeTest(data.editTest.htmlContent) });
      if (data.monthData && typeof data.monthData === 'object') Object.values(data.monthData).forEach(signById);
    }
    const body = Object.assign({ userRole, viewingYear, currentAcademicYear, availableYears }, data || {}, { _view: view });
    if (typeof cb === 'function') return cb(null, JSON.stringify(body));
    return res.json(body);
  };
  res.redirect = (a, b) => {
    const to = typeof a === 'number' ? b : a;
    const error = req.session.error, success = req.session.success;
    return res.json({ success: !error, message: error || success || '', redirect: to });
  };
  next();
}, loadBatches);

const adminOrOwner = requireAdminOrOwnerApi;
const adminOnly = requireAdminOnlyApi;
const h = (fn) => catchAsync(fn);

// Short-lived hand-over link to the website (see GET /teacher/sso) for pages the website still produces itself.
router.post('/web-link', (req, res) => {
  const jwt = require('jsonwebtoken');
  const next = String((req.body && req.body.next) || '/teacher/dashboard');
  if (!/^\/teacher\/[A-Za-z0-9_\-\/.?=&%]*$/.test(next)) return res.status(400).json({ error: 'Not allowed.' });
  const t = jwt.sign({ id: String(req.teacher._id), purpose: 'sso', next, year: req.viewingYear, jti: require('crypto').randomBytes(12).toString('hex') }, require('../../utils/jwtSecret').signSecret(), { expiresIn: '60s' });
  res.json({ url: '/teacher/sso?t=' + encodeURIComponent(t) });
});
router.get('/me', (req, res) => {
  const t = req.teacher;
  res.json({
    id: t._id, name: t.teacherName, teacherId: t.teacherId, role: t.role || 'teacher',
    availableYears: getAvailableAcademicYears(5), currentYear: calculateCurrentAcademicYear(), viewingYear: req.viewingYear,
  });
});

router.get('/dashboard', h(authController.renderDashboard));

// Batches
// Names only, for any staff member (the notice screen needs a batch list, and plain teachers may send notices).
router.get('/batches/list', h(async (req, res) => {
  const Batch = require('../../models/Batch');
  const { sortBatches } = require('../../utils/sortHelpers');
  const batches = await Batch.find({ academicYear: req.viewingYear }).select('name isActive academicYear').lean();
  batches.sort(sortBatches);
  res.json({ batches });
}));
router.get('/batches', adminOrOwner, h(batchController.renderManageBatches));
router.post('/batches', adminOrOwner, validate(createBatchSchema), h(batchController.processAddBatch));
router.post('/batches/:id', adminOrOwner, h(batchController.processEditBatch));

// Students
router.get('/students/search', require('../../utils/studentSearch'));
router.get('/students/:id/whatsapp', require('../../utils/whatsappMessage'));
router.get('/students', h(studentController.renderManageStudents));
router.get('/students/new', h(studentController.renderAddStudent));
router.post('/students/bulk-status', adminOrOwner, h(studentController.processBulkStudentStatus));
router.post('/students/bulk-save', h(studentController.processBulkSaveStudents));
router.get('/students/bulk-add', h(studentController.renderBulkAddStudents));
router.post('/students', upload.single('profilePhoto'), validate(createStudentSchema), h(studentController.processAddStudent));
router.get('/students/:id', h(studentController.renderViewProfile));
router.get('/students/:id/edit', adminOrOwner, h(studentController.renderEditProfile));
router.post('/students/:id/edit', adminOrOwner, upload.single('profilePhoto'), h(studentController.processEditProfile));
router.post('/students/:id/toggle-active', adminOrOwner, h(studentController.toggleActiveStatus));
const remarkLimiter = require('express-rate-limit')({
  store: new (require('../../utils/mongoRateStore'))('remark-draft'),
  windowMs: 60 * 60 * 1000,
  max: 40,
  keyGenerator: (req) => String((req.teacher && req.teacher._id) || 'anon'),
  validate: { keyGeneratorIpFallback: false },
  message: { success: false, message: 'Too many drafts this hour. Please try again later.' },
});
router.post('/students/:id/remark/draft', remarkLimiter, h(studentController.draftRemark));
router.post('/students/:id/remark', h(studentController.saveRemark));

// Attendance
router.get('/attendance', h(attendanceController.renderManageAttendance));
router.post('/attendance', h(attendanceController.processManageAttendance));
router.get('/attendance/bulk', h(attendanceController.renderBulkAttendance));
router.post('/attendance/bulk', h(attendanceController.processBulkSaveAttendance));
router.get('/attendance/detailed', h(attendanceController.renderDetailedAttendance));
router.get('/attendance/defaulters/:year/:month', h(attendanceController.renderDefaulters));
router.post('/attendance/send-emails', h(attendanceController.sendMonthlyAttendanceEmails));

// Fees (admin / owner)
router.get('/fees', adminOrOwner, h(feeController.renderManageFees));
router.post('/fees', adminOrOwner, validate(createFeeSchema), h(feeController.processAddFees));
router.post('/fees/delete/:id', adminOrOwner, h(feeController.deleteFee));
router.post('/fees/month-na', adminOrOwner, h(feeController.setMonthApplicability));
router.get('/fees/bulk', adminOrOwner, h(feeController.renderBulkFees));
router.post('/fees/bulk', adminOrOwner, h(feeController.processBulkSave));
router.get('/fees/revenue', adminOrOwner, h(feeController.renderRevenueReport));
router.get('/fees/defaulters', adminOrOwner, h(feeController.renderFeeDefaulters));
router.post('/fees/defaulters/remind', adminOrOwner, h(feeController.sendFeeReminderEmail));

// Tests and marks
router.get('/tests', h(testController.renderManageTests));
router.get('/generate-paper', h(testController.renderGeneratePaper));
router.post('/ai/generate-paper', h(testController.generatePaperAI));
router.get('/solutions', h(solutionController.renderSolutions));
router.get('/solutions/:id', h(solutionController.renderViewSolution));
router.get('/tests/bulk', h(testController.renderBulkTests));
router.post('/tests/bulk-create', h(testController.processBulkCreateTests));
router.post('/tests/bulk-update', h(testController.processBulkUpdateTests));
router.post('/tests/bulk-delete', adminOrOwner, h(testController.processBulkDeleteTests));
router.post('/tests', upload.single('questionPaperFile'), h(testController.processAddTest));
router.post('/tests/:id/delete', h(testController.processDeleteTest));
router.post('/tests/:id/lock', h(testController.processPaperLock));
router.post('/tests/:id', upload.single('questionPaperFile'), h(testController.processEditTest));
router.get('/tests-by-batch/:batchId', h(testController.apiGetTests));
router.get('/scores', h(testController.renderManageScore));
router.get('/scores/bulk', h(testController.renderBulkMarks));
router.get('/scores/matrix/:batchId', h(testController.apiScoreMatrix));
router.get('/scores/consolidated', h(testController.apiConsolidatedScores));
router.get('/scores/:batchId/:testId', h(testController.apiGetScores));
router.post('/scores/save', h(testController.apiSaveScores));
router.post('/scores/notify', h(testController.notifyScores));
router.get('/leaderboard', h(leaderboardController.renderLeaderboard));

// Exam timetable
router.get('/timetable', h(testController.renderTimetable));
router.post('/timetable/bulk', h(testController.processTimetableBulk));
router.post('/timetable/edit/:id', h(testController.processTimetableEdit));
router.post('/timetable/delete/:id', h(testController.processTimetableDelete));

// Syllabus
router.get('/syllabus', h(syllabusController.renderTracker));
router.post('/syllabus/update', h(syllabusController.updateChapterStatus));
router.post('/syllabus/update-count', h(syllabusController.updateChapterCount));

// Study material
router.get('/materials', h(resourceController.renderStudyMaterial));
router.post('/materials', upload.single('file'), h(resourceController.processStudyMaterialUpload));
router.post('/materials/repost-single/:id', h(resourceController.repostSingleMaterial));
router.post('/materials/repost-multiple', h(resourceController.repostMultipleMaterials));
router.put('/materials/:id', upload.single('file'), h(resourceController.processStudyMaterialUpdate));
router.delete('/materials/:id', h(resourceController.processStudyMaterialDelete));

// Reports, audit trail, money
router.get('/reports', adminOrOwner, h(reportsController.renderReports));
router.get('/audit', adminOnly, h(auditController.renderAuditTrail));
// Notices: any teacher can send one; the controller lets only the sender or an admin delete it.
const noticeController = require('../../controllers/noticeController');
router.get('/notices', h(noticeController.listForStaff));
router.post('/notices', h(noticeController.create));
router.delete('/notices/:id', h(noticeController.remove));

router.get('/finance', adminOrOwner, h(financeController.renderFinance));
router.post('/finance', adminOrOwner, h(financeController.addTransaction));
router.post('/finance/delete/:id', adminOrOwner, h(financeController.deleteTransaction));
router.get('/salaries', adminOrOwner, h(financeController.renderSalaries));
router.get('/my-salary', h(financeController.renderMySalary));

// Teachers (admin)
router.get('/teachers/new', adminOnly, h(authController.renderAddTeacher));
router.post('/teachers', adminOnly, validate(createTeacherSchema), h(authController.processAddTeacher));
router.get('/teachers/:id', adminOnly, h(authController.renderEditTeacher));
router.post('/teachers/:id', adminOnly, h(authController.processEditTeacher));

router.use(require('../../utils/apiErrorHandler'));

module.exports = router;
