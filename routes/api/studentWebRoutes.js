// JSON API for the React student pages (mounted at /api/v1/student-web).
// Same idea as staffRoutes: the website's own student controllers do the work, and
// `res.render(view, data)` answers with the data as JSON instead of HTML.
const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const catchAsync = require('../../utils/catchAsync');
const User = require('../../models/User');
const { upload } = require('../../utils/upload');
const { signId } = require('../../utils/hashUtils');
const { calculateCurrentAcademicYear, getAvailableAcademicYears } = require('../../utils/academicYear');

const dashboardController = require('../../controllers/student/dashboardController');
const profileController = require('../../controllers/student/profileController');
const attendanceController = require('../../controllers/student/attendanceController');
const testController = require('../../controllers/student/testController');
const feeController = require('../../controllers/student/feeController');
const contentController = require('../../controllers/student/contentController');
const timetableController = require('../../controllers/student/timetableController');
const leaderboardController = require('../../controllers/student/leaderboardController');
const syllabusController = require('../../controllers/student/syllabusController');
const solutionController = require('../../controllers/solutionController');

const h = (fn) => catchAsync(fn);

router.use(require('../../utils/apiQuery'));
router.use(async (req, res, next) => {
  try {
    const m = /^Bearer (.+)$/.exec(String(req.headers.authorization || ''));
    if (!m) return res.status(401).json({ error: 'Please log in.' });
    let decoded;
    try { decoded = require('../../utils/jwtSecret').verify(m[1]); } catch (e) { return res.status(401).json({ error: 'Session expired. Please log in again.' }); }
    if (decoded.role !== 'student') return res.status(403).json({ error: 'Students only.' });
    const student = await User.findById(decoded.id).select('+password').populate('batch').lean();
    if (!student) return res.status(401).json({ error: 'Account not found.' });
    if (decoded.pv && decoded.pv !== require('../../utils/tokenVersion').pwVersion(student)) return res.status(401).json({ error: 'Your password was changed. Please log in again.' });
    delete student.password;
    // A student with no batch yet gets a clear message (the website shows the same) instead of an error deep in a controller.
    if (!student.batch && student.isActive !== false && !req.path.startsWith('/profile') && req.path !== '/me') return res.status(400).json({ error: 'No batch has been assigned to your account yet. Please contact your teacher or admin.' });
    // The website lets a deactivated student sign in and only shows them a "contact the centre" page.
    if (student.isActive === false) return res.json({ deactivated: true, studentName: student.studentName });
    const current = calculateCurrentAcademicYear();
    req.currentAcademicYear = current; req.viewingYear = current; req.isStudent = true; req.isTeacher = false;
    req.user = student;
    req.session = { userId: String(student._id), role: 'student', userName: student.studentName, userIdString: student.studentId };
    res.locals = Object.assign(res.locals || {}, { viewingYear: current, currentAcademicYear: current, availableYears: getAvailableAcademicYears(5), isStudent: true, isTeacher: false });
    res.render = (view, data, cb) => {
    // Controllers that stop early call renderError(), which renders an error page. For the app that must be plain JSON
    // with the same status code, or the message shows up as "[object Object]".
    if (typeof view === 'string' && view.startsWith('error/')) {
      const msg = (data && (data.safeMessage || data.title)) || 'Something went wrong. Please try again.';
      if (typeof cb === 'function') return cb(null, JSON.stringify({ success: false, message: msg }));
      return res.json({ success: false, message: msg });
    }
      const sig = signId(String(student._id));
      if (data && Array.isArray(data.tests)) data.tests = data.tests.map((t) => { const o = t.toObject ? t.toObject() : Object.assign({}, t); if (!o.locked) o.sig = signId(String(o._id)); return o; });
      const body = Object.assign({ viewingYear: current, currentAcademicYear: current, sig }, data || {}, { _view: view });
      if (typeof cb === 'function') return cb(null, JSON.stringify(body));
      return res.json(body);
    };
    res.redirect = (a, b) => {
      const to = typeof a === 'number' ? b : a;
      const error = req.session.error, success = req.session.success;
      return res.json({ success: !error, message: error || success || '', redirect: to });
    };
    next();
  } catch (err) { next(err); }
});

router.post('/web-link', (req, res) => {
  const next = String((req.body && req.body.next) || '/student/dashboard');
  if (!/^\/student\/[A-Za-z0-9_\-\/.?=&%]*$/.test(next)) return res.status(400).json({ error: 'Not allowed.' });
  const t = jwt.sign({ id: String(req.user._id), purpose: 'sso-student', next, jti: require('crypto').randomBytes(12).toString('hex') }, require('../../utils/jwtSecret').signSecret(), { expiresIn: '60s' });
  res.json({ url: '/student/sso?t=' + encodeURIComponent(t) });
});
router.get('/me', (req, res) => res.json({ id: String(req.user._id), name: req.user.studentName, studentId: req.user.studentId, sig: signId(String(req.user._id)) }));
router.get('/dashboard', h(dashboardController.renderDashboard));
router.get('/profile', h(profileController.renderEditProfile));
router.post('/profile', upload.single('profilePhoto'), h(profileController.processEditProfile));
router.get('/attendance', h(attendanceController.renderAttendance));
router.get('/scores', h(testController.renderTestScore));
router.get('/take-test', h(testController.renderTakeTest));
router.get('/fees', h(feeController.renderFeePayment));
router.post('/fees/create-order', h(feeController.createOrder));
router.post('/fees/verify-payment', h(feeController.verifyPayment));
router.get('/content', h(contentController.renderContent));
router.get('/timetable', h(timetableController.renderTimetable));
router.post('/timetable/bulk', h(timetableController.processTimetableBulk));
router.post('/timetable/edit/:id', h(timetableController.processTimetableEdit));
router.post('/timetable/delete/:id', h(timetableController.processTimetableDelete));
router.post('/timetable/ocr', upload.single('timetableImage'), h(timetableController.processTimetableOCR));
router.get('/leaderboard', h(leaderboardController.renderLeaderboard));
router.get('/syllabus', h(syllabusController.renderTracker));
router.post('/syllabus/update', h(syllabusController.updateChapterStatus));
router.get('/solutions', h(solutionController.renderSolutions));
router.get('/solutions/:id', h(solutionController.renderViewSolution));

router.use(require('../../utils/apiErrorHandler'));

module.exports = router;
