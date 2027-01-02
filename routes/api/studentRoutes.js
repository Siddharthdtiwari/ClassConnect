const express = require('express');
const { istNow } = require("../../utils/istDate");
const router = express.Router();
const mongoose = require('mongoose');
const { requireStudentApiLogin } = require('../../middlewares/apiAuth');
const User = require('../../models/User');
const Score = require('../../models/Score');
const Fee = require('../../models/Fee');
const Attendance = require('../../models/Attendance');
const Test = require('../../models/Test');
const ExamTimetable = require('../../models/ExamTimetable');
const StudyMaterial = require('../../models/StudyMaterial');
const Batch = require('../../models/Batch');
const Syllabus = require('../../models/Syllabus');
const { NA_STATUS } = require('../../utils/feeHelpers');
const { logAudit } = require('../../utils/auditService');
const { calculateCurrentAcademicYear } = require('../../utils/academicYear');
const { signId } = require('../../utils/hashUtils');
const paperLock = require('../../utils/paperLock');

router.use(requireStudentApiLogin);

// ========== "ANYTHING NEW FOR ME?" ==========
// The app asks this a couple of times a day (and when opened) and shows phone notifications for the answer.
// No "since" = first run: just returns the time so nothing old is announced.
router.get('/updates', async (req, res) => {
  try {
    const now = new Date();
    const since = req.query.since ? new Date(String(req.query.since)) : null;
    if (!since || isNaN(since.getTime())) return res.json({ now, items: [] });
    const floor = new Date(Date.now() - 3 * 86400000); // never announce anything older than 3 days
    const from = since < floor ? floor : since;
    const student = req.user;
    const batchId = student.batch && (student.batch._id || student.batch);
    const items = [];

    const fees = await Fee.find({ studentId: student.studentId, batch: batchId, status: 'Paid', amount: { $gt: 0 }, updatedAt: { $gt: from } }).sort({ updatedAt: -1 }).limit(5).lean();
    fees.forEach(f => items.push({ id: 'fee-' + f._id + '-' + f.amount, title: 'Fees received', body: 'We received Rs. ' + f.amount + (f.month ? ' for ' + f.month : '') + '. Thank you!', screen: 'fees' }));

    const istDay = (d) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
    const att = await Attendance.find({ batch: batchId, updatedAt: { $gt: from }, 'records.studentId': student.studentId }).sort({ date: -1 }).limit(3).lean();
    att.forEach(a => {
      if (istDay(a.date) !== istDay(now)) return; // only "today" is news
      const rec = a.records.find(x => x.studentId === student.studentId);
      if (rec && (rec.status === 'P' || rec.status === 'A')) items.push({ id: 'att-' + istDay(a.date) + '-' + rec.status, title: 'Attendance', body: rec.status === 'P' ? 'You were marked present today.' : 'You were marked absent today.', screen: 'attendance' });
    });

    const tests = await Test.find({ batch: batchId, createdAt: { $gt: from } }).sort({ createdAt: -1 }).limit(5).lean();
    tests.forEach(t => items.push({ id: 'test-' + t._id, title: 'New test', body: t.testName + ' (' + t.subject + ')', screen: 'scores' }));

    const mats = await StudyMaterial.find({ batch: batchId, createdAt: { $gt: from } }).sort({ createdAt: -1 }).limit(5).lean();
    mats.forEach(m => items.push({ id: 'mat-' + m._id, title: 'New study material', body: (m.subject + ': ' + (m.description || m.materialType)).slice(0, 120), screen: 'content' }));

    const notices = await require('../../models/Notice').find(require('../../controllers/noticeController').visibleToStudent(student, { createdAt: { $gt: from } })).sort({ createdAt: -1 }).limit(5).lean();
    notices.forEach(n => items.push({ id: 'notice-' + n._id, title: n.title.slice(0, 60), body: n.message.slice(0, 120), screen: 'dashboard' }));

    res.json({ now, items });
  } catch (err) {
    res.status(500).json({ error: 'Could not load updates' });
  }
});

// ========== NOTICES (sent by teachers) ==========
router.get('/notices', require('../../utils/catchAsync')(require('../../controllers/noticeController').listForStudent));

// ========== DASHBOARD ==========
router.get('/dashboard', async (req, res) => {
  try {
    const student = req.user;
    const studentId = student.studentId;

    const recentFees = await Fee.find({ studentId, status: 'Paid', batch: student.batch._id })
      .sort({ datePaid: -1 })
      .limit(6)
      .lean();

    const recentScores = await Score.find({ studentId, batch: student.batch._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('testId', 'testDate totalMarks subject')
      .lean();

    const allAttendanceRecords = await Attendance.find({
      'records.studentId': studentId,
      batch: student.batch._id,
    }).lean();

    let presentDays = 0, absentDays = 0, totalDays = 0;
    allAttendanceRecords.forEach((dayRecord) => {
      totalDays++;
      const record = dayRecord.records.find((r) => r.studentId === studentId);
      if (record && record.status === 'P') presentDays++;
      if (record && record.status === 'A') absentDays++;
    });

    const attendancePercentage =
      (presentDays + absentDays) > 0 ? ((presentDays / (presentDays + absentDays)) * 100).toFixed(1) : 0;

    // Compute rank globally (all batches in the current academic year), matching the
    // leaderboard screen — including the same fallback to the previous year when no
    // current-year students have points yet.
    const { calculateCurrentAcademicYear } = require('../../utils/academicYear');
    const currentYear = calculateCurrentAcademicYear();
    let yearBatches = await require('../../models/Batch').find({ academicYear: currentYear }).select('_id').lean();
    let yearBatchIds = yearBatches.map(b => b._id);
    let allYearStudents = await User.find({ batch: { $in: yearBatchIds }, isActive: { $ne: false } }).sort({ points: -1 }).lean();
    // Mirror the leaderboard's fallback: if nobody in the current year has points yet,
    // rank against the previous year's cohort (same as what the leaderboard displays).
    const hasPoints = allYearStudents.some(s => s.points > 0);
    if (!hasPoints) {
      const startYear = parseInt(currentYear.split('-')[0]);
      const fallbackYear = `${startYear - 1}-${String(startYear).slice(2)}`;
      const prevBatches = await require('../../models/Batch').find({ academicYear: fallbackYear }).select('_id').lean();
      const prevStudents = await User.find({ batch: { $in: prevBatches.map(b => b._id) }, isActive: { $ne: false } }).sort({ points: -1 }).lean();
      if (prevStudents.length > 0) allYearStudents = prevStudents;
    }
    let studentRank = '-';
    const rankIndex = allYearStudents.findIndex(s => s._id.toString() === student._id.toString());
    if (rankIndex !== -1) studentRank = require('../../utils/rank').withRanks(allYearStudents)[rankIndex];

    const feeDue = await require('../../utils/feeDue').studentFeeDue(student);

    res.json({
      feeDue,
      student: {
        id: student._id,
        name: student.studentName,
        studentId: student.studentId,
        points: student.points || 0,
        rank: studentRank,
        profilePhoto: student.profilePhoto,
        monthlyFee: student.monthlyFee || 0,
        batch: student.batch
      },
      metrics: { attendancePercentage, presentDays, absentDays, totalDays },
      recentScores,
      recentFees,
      // Signed public document links (same ones the website shares): the app opens them in its viewer.
      links: {
        report: `/public/report/${student._id}/${signId(student._id)}`,
        feeSummary: `/public/fee-summary/${student._id}/${signId(student._id)}`,
      },
    });
  } catch (err) {
    console.error('Student API dashboard error:', err);
    res.status(500).json({ error: 'Error loading dashboard' });
  }
});

// ========== ATTENDANCE ==========
router.get('/attendance', async (req, res) => {
  try {
    const student = req.user;
    const studentId = student.studentId;
    const attendanceDocs = await Attendance.find({ batch: student.batch._id }).lean();

    const attendanceData = {};
    attendanceDocs.forEach((doc) => {
      const studentRecord = doc.records.find((r) => r.studentId === studentId);
      if (studentRecord) {
        let status;
        if (studentRecord.status === 'P') status = 'present';
        else if (studentRecord.status === 'A') status = 'absent';
        else if (studentRecord.status === 'H') status = 'holiday';
        const dateObj = new Date(doc.date);
        const formatted = dateObj.toISOString().split('T')[0];
        attendanceData[formatted] = status;
      }
    });

    res.json({ attendanceData });
  } catch (err) {
    console.error('Student API attendance error:', err);
    res.status(500).json({ error: 'Error fetching attendance' });
  }
});

// ========== FEES ==========
router.get('/fees', async (req, res) => {
  try {
    const student = req.user;
    const months = [
      'May', 'June', 'July', 'August', 'September', 'October',
      'November', 'December', 'January', 'February', 'March', 'April'
    ];
    const calendarToAcademic = { 4:0, 5:1, 6:2, 7:3, 8:4, 9:5, 10:6, 11:7, 0:8, 1:9, 2:10, 3:11 };
    const now = istNow();
    const currentMonthIndex = now.getMonth();
    const currentAcademicIndex = calendarToAcademic[currentMonthIndex];
    const FEE_DUE_DAY = 10;
    const monthsElapsed = require('../../utils/feeHelpers').monthsElapsedFor(student.batch && student.batch.academicYear, now);

    let academicStartYear;
    if (student.batch && student.batch.academicYear) {
      academicStartYear = parseInt(student.batch.academicYear.split('-')[0]);
    } else {
      academicStartYear = currentMonthIndex >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    }
    const yearForMonthIndex = (idx) => idx < 8 ? academicStartYear : academicStartYear + 1;

    const fees = await Fee.find({ studentId: student.studentId, batch: student.batch._id }).lean();

    const feesByMonth = months.map((month, idx) => {
      const feeYear = yearForMonthIndex(idx);
      const feeRecord = fees.find((f) => f.month === month && Number(f.year) === feeYear);
      if (feeRecord && feeRecord.status === NA_STATUS) {
        // Month does not apply to this student (joined mid-year / on a break).
        return { month, amount: 0, status: 'N/A', reason: feeRecord.naReason || '', datePaid: null, year: feeYear };
      } else if (feeRecord) {
        return { _id: feeRecord._id, month, amount: Number(feeRecord.amount || 0), status: feeRecord.status || 'Paid', datePaid: feeRecord.datePaid, year: feeYear, receiptNo: feeRecord.receiptNo };
      } else if (idx < monthsElapsed) {
        return { month, amount: Number(student.monthlyFee || 0), status: 'Due', datePaid: null, year: feeYear };
      } else {
        return { month, amount: Number(student.monthlyFee || 0), status: 'Not Yet Due', datePaid: null, year: feeYear };
      }
    });

    const monthlyFee = Number(student.monthlyFee || 0);
    const dueMonthsCount = feesByMonth.filter((f) => f.status === 'Due').length;
    const totalDue = monthlyFee * dueMonthsCount;

    res.json({
      feesByMonth, totalDue, monthlyFee,
      links: { feeSummary: `/public/fee-summary/${student._id}/${signId(student._id)}` },
    });
  } catch (err) {
    console.error('Student API fees error:', err);
    res.status(500).json({ error: 'Error loading fees' });
  }
});

// ========== TEST SCORES ==========
router.get('/scores', async (req, res) => {
  try {
    const student = req.user;
    const scores = await Score.find({ studentId: student.studentId, batch: student.batch._id })
      .populate('testId')
      .lean();

    const scoresBySubject = {};
    scores.forEach((score) => {
      const subject = score.testId?.subject || 'Unknown';
      if (!scoresBySubject[subject]) scoresBySubject[subject] = [];
      const tid = score.testId?._id ? String(score.testId._id) : '';
      scoresBySubject[subject].push({
        testId: tid,
        sig: tid ? signId(tid) : '',
        hasPaper: !!(score.testId && !paperLock.isLocked(score.testId) && (score.testId.questionPaper || score.testId.htmlContent)),
        locked: paperLock.isLocked(score.testId),
        unlocksAt: paperLock.isLocked(score.testId) ? score.testId.paperUnlockAt : null,
        testName: score.testName,
        topic: score.testId?.topic || 'No topic',
        score: score.score,
        percentage: score.percentage,
        total: score.testId?.totalMarks || 100,
        testDate: score.testId?.testDate,
      });
    });

    res.json({ scoresBySubject });
  } catch (err) {
    console.error('Student API scores error:', err);
    res.status(500).json({ error: 'Error fetching scores' });
  }
});

// ========== TIMETABLE ==========
router.get('/timetable', async (req, res) => {
  try {
    const student = req.user;
    const studentBatchId = student.batch ? student.batch._id : null;
    if (!studentBatchId) return res.json({ entries: [] });

    const entries = await ExamTimetable.find({
      batch: studentBatchId,
      $or: [
        { addedBy: 'teacher' },
        { addedBy: 'student', addedById: student.studentId }
      ]
    }).sort({ examDate: 1 }).lean();

    res.json({ entries });
  } catch (err) {
    console.error('Student API timetable error:', err);
    res.status(500).json({ error: 'Error fetching timetable' });
  }
});

// A student adds, edits and deletes only the exams they entered themselves (same rules as the website).
const EXAM_TYPES = ['Unit Test 1', 'Unit Test 2', 'Semester 1', 'Semester 2', 'Class Test'];
const examFields = (b) => {
  const examType = String(b.examType || '').trim();
  const subject = String(b.subject || '').trim();
  const chapters = String(b.chapters || '').trim() || 'All';
  const examDate = new Date(b.examDate);
  if (!EXAM_TYPES.includes(examType)) return { error: 'Choose a valid exam type.' };
  if (!subject) return { error: 'Enter the subject.' };
  if (!b.examDate || isNaN(examDate.getTime())) return { error: 'Choose the exam date.' };
  return { value: { examType, subject, chapters, examDate } };
};
const ownExam = async (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return null;
  const entry = await ExamTimetable.findById(req.params.id);
  const batchId = req.user.batch && req.user.batch._id ? req.user.batch._id : req.user.batch;
  if (!entry || entry.addedBy !== 'student' || entry.addedById !== req.user.studentId || !batchId || String(entry.batch) !== String(batchId)) return null;
  return entry;
};

router.post('/timetable', async (req, res) => {
  try {
    const student = req.user;
    const batchId = student.batch && student.batch._id ? student.batch._id : null;
    if (!batchId) return res.status(400).json({ error: 'No batch assigned to your profile.' });
    const rows = Array.isArray(req.body.exams) ? req.body.exams : [req.body];
    if (rows.length === 0 || rows.length > 30) return res.status(400).json({ error: 'Add between 1 and 30 exams at a time.' });
    const docs = [];
    for (const r of rows) {
      const f = examFields(r);
      if (f.error) return res.status(400).json({ error: f.error });
      docs.push({ ...f.value, batch: batchId, studentRef: student._id, addedBy: 'student', addedById: student.studentId, addedByName: student.studentName, addedByBatch: batchId });
    }
    const created = await ExamTimetable.insertMany(docs);
    res.json({ success: true, count: created.length, entries: created });
  } catch (err) {
    console.error('Student API add exam error:', err);
    res.status(500).json({ error: 'Could not add the exam.' });
  }
});

router.put('/timetable/:id', async (req, res) => {
  try {
    const entry = await ownExam(req);
    if (!entry) return res.status(403).json({ error: 'You can only change exams you added yourself.' });
    const f = examFields(req.body);
    if (f.error) return res.status(400).json({ error: f.error });
    Object.assign(entry, f.value);
    await entry.save();
    res.json({ success: true, entry });
  } catch (err) {
    console.error('Student API edit exam error:', err);
    res.status(500).json({ error: 'Could not update the exam.' });
  }
});

router.delete('/timetable/:id', async (req, res) => {
  try {
    const entry = await ownExam(req);
    if (!entry) return res.status(403).json({ error: 'You can only delete exams you added yourself.' });
    await entry.deleteOne();
    res.json({ success: true });
  } catch (err) {
    console.error('Student API delete exam error:', err);
    res.status(500).json({ error: 'Could not delete the exam.' });
  }
});

// ========== LEADERBOARD ==========
router.get('/leaderboard', async (req, res) => {
  try {
    const student = req.user;
    const { calculateCurrentAcademicYear } = require('../../utils/academicYear');
    let targetYear = calculateCurrentAcademicYear();

    let batches = await Batch.find({ academicYear: targetYear }).select('_id').lean();
    let viewingBatches = batches.map(b => b._id);
    let allStudents = await User.find({ batch: { $in: viewingBatches } }).lean();

    const hasPoints = allStudents.some(s => s.points > 0);
    if (!hasPoints) {
      const startYear = parseInt(targetYear.split('-')[0]);
      const fallbackYear = `${startYear - 1}-${String(startYear).slice(2)}`;
      const prevBatches = await Batch.find({ academicYear: fallbackYear }).select('_id').lean();
      const prevStudents = await User.find({ batch: { $in: prevBatches.map(b => b._id) } }).lean();
      if (prevStudents.length > 0) { allStudents = prevStudents; targetYear = fallbackYear; }
    }

    allStudents.forEach((s) => { if (typeof s.points !== 'number') s.points = 0; });
    allStudents.sort((a, b) => b.points - a.points);

    const ranks = require('../../utils/rank').withRanks(allStudents); // equal points share a rank
    const entries = allStudents.map((s, i) => ({
      rank: ranks[i], name: s.studentName, studentId: s.studentId === req.user.studentId ? s.studentId : '', score: s.points, // other students' IDs are not shared
      avatar: s.profilePhoto || s.studentName.split(' ').map(n => n[0]).join('').toUpperCase(),
      batch: s.batch ? String(s.batch) : null, isActive: s.isActive !== false,
    }));

    const globalLeaderboard = entries;
    // Preserve each student's GLOBAL rank in the batch view — previously the batch
    // leaderboard re-ranked from #1, so a student at #3 globally looked like #1 in
    // their batch. Now both views show the same rank number.
    const batchLeaderboard = entries.filter(e => e.batch && e.batch === String(student.batch._id));

    res.json({ globalLeaderboard, batchLeaderboard, viewingYear: targetYear });
  } catch (err) {
    console.error('Student API leaderboard error:', err);
    res.status(500).json({ error: 'Error fetching leaderboard' });
  }
});

// ========== STUDY MATERIALS ==========
router.get('/content', async (req, res) => {
  try {
    const student = req.user;
    const studentBatchId = student.batch ? student.batch._id : null;
    if (!studentBatchId) return res.json({ materials: [], tests: [] });

    const materials = await StudyMaterial.find({ batch: studentBatchId }).lean();
    const rawTests = await Test.find({ batch: studentBatchId }).lean();
    // Do not ship every paper's full HTML in the list: send a signed link flag instead (keeps the response small and fast).
    const tests = rawTests.map((rt) => { const locked = paperLock.isLocked(rt); const { htmlContent, ...t } = paperLock.maskIfLocked(rt); return locked ? t : { ...t, hasPaper: !!(t.questionPaper || htmlContent), sig: signId(t._id) }; });

    res.json({ materials, tests });
  } catch (err) {
    console.error('Student API content error:', err);
    res.status(500).json({ error: 'Error loading content' });
  }
});

// ========== ONLINE FEE PAYMENT (Razorpay) ==========
// Reuses the web portal's controller: order creation + HMAC verification + fee recording + receipt email.
const studentFeeController = require('../../controllers/student/feeController');

router.post('/fees/create-order', async (req, res, next) => {
  // Wrap to append the public key id, which the mobile checkout needs (web gets it via server render).
  const originalJson = res.json.bind(res);
  res.json = (body) => originalJson(
    body && body.id ? { ...body, key_id: process.env.RAZORPAY_KEY_ID } : body
  );
  studentFeeController.createOrder(req, res, next);
});

router.post('/fees/verify-payment', studentFeeController.verifyPayment);

// ========== SYLLABUS ==========
router.get('/syllabus', async (req, res) => {
  try {
    const student = req.user;
    const studentBatchId = student.batch ? student.batch._id : null;
    if (!studentBatchId) return res.json({ records: [] });

    const StudentSyllabusProgress = require('../../models/StudentSyllabusProgress');
    const [records, mine] = await Promise.all([
      Syllabus.find({ batch: studentBatchId }).populate('batch').lean(),
      StudentSyllabusProgress.find({ userRef: student._id, batch: studentBatchId }).lean(),
    ]);
    const bySubject = {};
    mine.forEach((m) => { bySubject[m.subject] = m.chapterStatuses || {}; });
    // chapterStatuses = what the teacher has taught; myStatuses = this student's own revision ticks.
    res.json({ records: records.map((r) => ({ ...r, myStatuses: bySubject[r.subject] || {} })) });
  } catch (err) {
    console.error('Student API syllabus error:', err);
    res.status(500).json({ error: 'Error loading syllabus' });
  }
});

// A student ticks a chapter as revised (their own list, separate from what the teacher has taught).
router.post('/syllabus/update', async (req, res) => {
  try {
    const { subject, chapterNo, status } = req.body || {};
    if (!subject || !chapterNo || !['completed', 'incomplete'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Missing or invalid fields.' });
    }
    const student = req.user;
    const batchId = student.batch && (student.batch._id || student.batch);
    if (!batchId) return res.status(400).json({ success: false, error: 'No batch assigned.' });
    const StudentSyllabusProgress = require('../../models/StudentSyllabusProgress');
    const syl = await Syllabus.findOne({ batch: batchId, subject }).lean();
    const total = syl ? (syl.totalChapters || 10) : 10;
    if (Number(chapterNo) < 1 || Number(chapterNo) > total) return res.status(400).json({ success: false, error: 'Invalid chapter for this subject.' });
    let rec = await StudentSyllabusProgress.findOne({ userRef: student._id, batch: batchId, subject });
    if (!rec) rec = new StudentSyllabusProgress({ userRef: student._id, studentId: student.studentId, batch: batchId, subject, chapterStatuses: {} });
    if (!rec.chapterStatuses) rec.chapterStatuses = new Map();
    rec.chapterStatuses.set(String(chapterNo), status);
    await rec.save();
    res.json({ success: true, message: 'Progress updated.' });
  } catch (err) {
    console.error('Student API syllabus update error:', err);
    res.status(500).json({ success: false, error: 'Server error.' });
  }
});

// ========== PROFILE ==========
router.get('/profile', async (req, res) => {
  try {
    const student = req.user;
    res.json({
      id: student._id,
      name: student.studentName,
      studentId: student.studentId,
      email: student.email,
      mobileNo: student.mobileNo,
      profilePhoto: student.profilePhoto,
      points: student.points,
      monthlyFee: student.monthlyFee,
      batch: student.batch,
    });
  } catch (err) {
    res.status(500).json({ error: 'Error loading profile' });
  }
});

router.put('/profile', async (req, res) => {
  try {
    const { email, mobileNo, password, currentPassword } = req.body; // the name is set by the centre and cannot be changed here
    const student = await User.findById(req.user._id).select('+password');
    // Changing the password needs the current one, so a stolen login token alone cannot take the account over.
    if (password) {
      const okCurrent = typeof currentPassword === 'string' && currentPassword && await require('bcrypt').compare(currentPassword, student.password);
      if (!okCurrent) return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    let passwordChanged = false;

    const { cleanText, cleanMobile } = require('../../utils/inputClean');
    if (email !== undefined && email !== '') {
      const e = cleanText(120)(String(email)).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return res.status(400).json({ error: 'Please enter a valid email address.' });
      student.email = e;
    }
    if (mobileNo) {
      const m = cleanMobile(String(mobileNo));
      if (m.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      student.mobileNo = m;
    }
    if (password) {
      if (String(password).length < 6 || String(password).length > 72) return res.status(400).json({ error: 'Password must be 6 to 72 characters.' });
      const bcrypt = require('bcrypt');
      student.password = await bcrypt.hash(password, 12);
      passwordChanged = true;
    }

    await student.save();

    await logAudit(req, {
      action: passwordChanged ? "PASSWORD_CHANGE" : "UPDATE",
      entityType: "User",
      entityId: student._id,
      details: "Student updated their profile via mobile app",
      academicYear: calculateCurrentAcademicYear(),
      performedBy: student.studentName,
      performedById: student.studentId,
      userRole: "Student",
    });

    const studentObj = student.toObject();
    delete studentObj.password;
    res.json({ success: true, student: studentObj });
  } catch (err) {
    res.status(500).json({ error: 'Error updating profile' });
  }
});

module.exports = router;
