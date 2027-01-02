const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { requireTeacherApiLogin, requireAdminOrOwnerApi, requireAdminOnlyApi } = require('../../middlewares/apiAuth');
const User = require('../../models/User');
const Batch = require('../../models/Batch');
const { sortStudentsByBatchAndId, sortBatches } = require('../../utils/sortHelpers');
const Teacher = require('../../models/Teacher');
const Test = require('../../models/Test');
const Fee = require('../../models/Fee');
const Score = require('../../models/Score');
const Attendance = require('../../models/Attendance');
const AuditLog = require('../../models/AuditLog');
const EmailLog = require('../../models/EmailLog');
const ExamTimetable = require('../../models/ExamTimetable');
const StudyMaterial = require('../../models/StudyMaterial');
const Syllabus = require('../../models/Syllabus');
const { calculateCurrentAcademicYear, getAvailableAcademicYears } = require('../../utils/academicYear');
const { logAudit } = require('../../utils/auditService');
const { NA_STATUS, naMonthSet, billableMonths } = require('../../utils/feeHelpers');
const { upload, uploadToCloudinary } = require('../../utils/upload');
const validate = require('../../middlewares/validate');
const { 
  createBatchSchema, 
  createStudentSchema, 
  createTeacherSchema, 
  createFeeSchema, 
  saveAttendanceSchema, 
  createTestSchema 
} = require('../../validations/teacherSchema');

// Controllers for PDF & Bulk
const studentController = require('../../controllers/teacher/studentController');
const feeController = require('../../controllers/teacher/feeController');
const attendanceController = require('../../controllers/teacher/attendanceController');
const testController = require('../../controllers/teacher/testController');
const resourceController = require('../../controllers/teacher/resourceController');

router.use(requireTeacherApiLogin);

// ========== "ANYTHING NEW FOR ME?" (phone notifications for staff) ==========
// The app asks this twice a day and when opened, and shows phone notifications for the answer:
//  - owner/admin: fees a student paid online since the last check;
//  - everyone: a reminder when attendance has not been marked today for a batch that has students.
// No "since" = first run: just returns the time so nothing old is announced.
router.get("/updates", async (req, res) => {
  try {
    const now = new Date();
    const since = req.query.since ? new Date(String(req.query.since)) : null;
    if (!since || isNaN(since.getTime())) return res.json({ now, items: [] });
    const floor = new Date(Date.now() - 3 * 86400000); // never announce anything older than 3 days
    const from = since < floor ? floor : since;
    const items = [];

    if (["owner", "admin"].includes(req.teacher.role)) {
      const paid = await Fee.find({ method: "Razorpay", status: "Paid", amount: { $gt: 0 }, updatedAt: { $gt: from } }).sort({ updatedAt: -1 }).limit(6).lean();
      paid.slice(0, 5).forEach((f) => items.push({ id: "fee-" + f._id + "-" + f.amount, title: "Fees received", body: "Rs. " + f.amount + " from " + String(f.studentName || "a student").slice(0, 40) + (f.month ? " for " + f.month : "") + ".", screen: "fees" }));
      if (paid.length > 5) items.push({ id: "fee-more-" + paid[0]._id, title: "More fees received", body: "Several more students paid online. Open Fees to see them.", screen: "fees" });
    }

    // Attendance reminder: one per day (the id carries the date), only when some batch with students has no record today.
    const istDay = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    const today = new Date(istDay + "T00:00:00.000Z");
    const batches = await Batch.find({ academicYear: calculateCurrentAcademicYear(), isActive: { $ne: false } }).select("name").lean();
    const withStudents = batches.length ? await User.aggregate([{ $match: { batch: { $in: batches.map((b) => b._id) }, isActive: { $ne: false } } }, { $group: { _id: "$batch" } }]) : [];
    const have = new Set(withStudents.map((b) => String(b._id)));
    const marked = new Set((await Attendance.find({ date: today, batch: { $in: batches.map((b) => b._id) } }).select("batch").lean()).map((a) => String(a.batch)));
    const missing = batches.filter((b) => have.has(String(b._id)) && !marked.has(String(b._id)));
    if (missing.length) {
      const names = [...missing].sort(sortBatches).map((b) => b.name);
      items.push({ id: "attrem-" + istDay, title: "Attendance not marked today", body: names.length <= 4 ? "Still to mark: " + names.join(", ") + "." : names.length + " batches still need attendance today.", screen: "attendance" });
    }

    res.json({ now, items });
  } catch (err) {
    console.error("Staff updates failed:", err);
    res.status(500).json({ error: "Could not load updates" });
  }
});

// ========== DASHBOARD ==========
router.get('/dashboard', async (req, res) => {
  try {
    const teacher = req.teacher;
    const academicYear = /^\d{4}-\d{2}$/.test(String(req.query.year || '')) ? String(req.query.year) : calculateCurrentAcademicYear();
    const yearBatches = await Batch.find({ academicYear }).distinct('_id');

    const [totalStudents, upcomingTestsCount, revenueAgg, upcomingTests, recentPayments, activeBatches] = await Promise.all([
      User.countDocuments({ batch: { $in: yearBatches } }),
      Test.countDocuments({ batch: { $in: yearBatches }, testDate: { $gte: new Date() } }),
      Fee.aggregate([{ $match: { batch: { $in: yearBatches }, status: 'Paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Test.find({ batch: { $in: yearBatches }, testDate: { $gte: new Date() } }).populate('batch').sort({ testDate: 1 }).limit(3).lean(),
      Fee.find({ batch: { $in: yearBatches }, status: 'Paid' }).populate('batch').sort({ datePaid: -1 }).limit(4).lean(),
      Batch.find({ academicYear, isActive: true }).lean(),
    ]);

    const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

    const batchCounts = await Promise.all(activeBatches.map(async (b) => {
      const count = await User.countDocuments({ batch: b._id });
      return { ...b, studentCount: count };
    }));

    res.json({
      teacher: { name: teacher.teacherName, teacherId: teacher.teacherId },
      // revenue and payments are for admin/owner only (the website hides them from plain teachers too)
      metrics: { totalStudents, upcomingTests: upcomingTestsCount, totalRevenue: ['admin', 'owner'].includes(teacher.role) ? totalRevenue : 0 },
      upcomingTests,
      recentPayments: ['admin', 'owner'].includes(teacher.role) ? recentPayments : [],
      activeBatches: batchCounts,
      academicYear,
      availableYears: getAvailableAcademicYears(5),
    });
  } catch (err) {
    console.error('Teacher API dashboard error:', err);
    res.status(500).json({ error: 'Error loading dashboard' });
  }
});

// ========== PROFILE MANAGEMENT ==========
router.put('/profile', async (req, res) => {
  try {
    const { name, email, mobileNo, password, currentPassword } = req.body;
    // req.teacher._id is a Teacher document's id — this must look it up in the
    // Teacher collection, not User (the student collection), or the lookup always
    // returns null and every field assignment below throws.
    const teacher = await Teacher.findById(req.teacher._id).select('+password');
    if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
    // Changing the password needs the current one, so a stolen login token alone cannot take the account over.
    if (password) {
      const okCurrent = typeof currentPassword === 'string' && currentPassword && await bcrypt.compare(currentPassword, teacher.password);
      if (!okCurrent) return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    let pwdChanged = false;
    if (name) teacher.teacherName = name;
    if (email) teacher.email = email;
    if (mobileNo) teacher.phone = mobileNo;
    if (password) {
      if (typeof password !== 'string' || password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Password must be 8 to 72 characters.' });
      teacher.password = await bcrypt.hash(password, 12);
      pwdChanged = true;
    }

    await teacher.save();

    await logAudit(req, {
      action: 'UPDATE',
      entityType: 'Teacher',
      entityId: teacher._id,
      details: `Updated profile for ${teacher.teacherName} (mobile app)`,
      academicYear: calculateCurrentAcademicYear(),
      performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId,
      userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'
    });
    if (pwdChanged) {
      await logAudit(req, {
        action: 'PASSWORD_CHANGE',
        entityType: 'Teacher',
        entityId: teacher._id,
        details: `Password changed for ${teacher.teacherName} (mobile app)`,
        academicYear: calculateCurrentAcademicYear(),
        performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId,
        userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'
      });
    }

    const out = teacher.toObject(); delete out.password; // never send the hash back
    res.json({ success: true, teacher: out });
  } catch (err) {
    console.error('Teacher API profile update error:', err);
    res.status(500).json({ error: 'Error updating profile' });
  }
});

// ========== BATCH MANAGEMENT ==========
router.get('/batches', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batches = await Batch.find({ academicYear }).lean();
    batches.sort(sortBatches);
    const batchesWithCounts = await Promise.all(batches.map(async (batch) => {
      const studentCount = await User.countDocuments({ batch: batch._id });
      return { ...batch, studentCount };
    }));
    res.json({ batches: batchesWithCounts, academicYear });
  } catch (err) {
    res.status(500).json({ error: 'Error loading batches' });
  }
});

// Create New Batch
router.post('/batches', requireAdminOrOwnerApi, validate(createBatchSchema), async (req, res) => {
  try {
    const { name, description } = req.body;
    const wa = String(req.body.whatsappLink || '').trim();
    if (wa && !/^https:\/\/(chat\.whatsapp\.com|wa\.me)\//i.test(wa)) return res.status(400).json({ error: 'WhatsApp link must start with https://chat.whatsapp.com/' });
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();
    if (!name || name.trim() === '') return res.status(400).json({ error: 'Batch name is required' });
    const existing = await Batch.findOne({ name: name.trim(), academicYear });
    if (existing) return res.status(400).json({ error: 'Batch already exists' });
    const newBatch = new Batch({ name: name.trim(), academicYear, description: description?.trim() || '', whatsappLink: wa, isActive: true });
    await newBatch.save();
    await logAudit(req, { action: 'CREATE', entityType: 'Batch', entityId: newBatch._id, details: `Created batch: ${newBatch.name}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, batch: newBatch });
  } catch (err) {
    res.status(500).json({ error: 'Error creating batch' });
  }
});

router.put('/batches/:id', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const { name, description, isActive } = req.body;
    const wa = req.body.whatsappLink === undefined ? undefined : String(req.body.whatsappLink || '').trim();
    if (wa && !/^https:\/\/(chat\.whatsapp\.com|wa\.me)\//i.test(wa)) return res.status(400).json({ error: 'WhatsApp link must start with https://chat.whatsapp.com/' });
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Batch not found' });
    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ error: 'Batch not found' });
    if (name) batch.name = name.trim();
    if (description !== undefined) batch.description = description.trim();
    if (isActive !== undefined) batch.isActive = isActive;
    if (wa !== undefined) batch.whatsappLink = wa;
    await batch.save();
    await logAudit(req, { action: 'UPDATE', entityType: 'Batch', entityId: batch._id, details: `Updated batch: ${batch.name}`, academicYear: batch.academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, batch });
  } catch (err) {
    res.status(500).json({ error: 'Error updating batch' });
  }
});

// ========== STUDENT MANAGEMENT ==========
router.get('/student_profile/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
    const student = await User.findById(req.params.id).populate('batch').lean();
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const studentId = student.studentId;
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');

    const recentFees = await Fee.find({ studentId: studentId, status: "Paid", batch: { $in: batchIds } })
      .populate('batch')
      .sort({ datePaid: -1 })
      .lean();

    const recentScores = await Score.find({ studentId: studentId, batch: { $in: batchIds } })
      .sort({ createdAt: -1 })
      .lean();

    const allAttendanceRecords = await Attendance.find({
      "records.studentId": studentId,
      batch: { $in: batchIds },
    }).lean();

    let presentDays = 0;
    let absentDays = 0;
    let totalDays = 0;

    allAttendanceRecords.forEach((dayRecord) => {
      totalDays++;
      const record = dayRecord.records.find((r) => r.studentId === studentId);
      if (record && record.status === "P") presentDays++;
      if (record && record.status === "A") absentDays++;
    });

    const attendancePercentage = (presentDays + absentDays) > 0 ? ((presentDays / (presentDays + absentDays)) * 100).toFixed(1) : 0;

    const allStudents = await User.find({ batch: { $in: batchIds }, isActive: { $ne: false } })
      .populate('batch')
      .sort({ points: -1 })
      .lean();

    let studentRank = "-";
    const rankIndex = allStudents.findIndex(s => s._id.toString() === student._id.toString());
    if (rankIndex !== -1) {
      studentRank = require('../../utils/rank').withRanks(allStudents)[rankIndex];
    }

    const { password: _pw, ...safeStudent } = student; // never send the stored password hash to the phone
    const sid = require('../../utils/hashUtils').signId(student._id);
    // Fees are admin/owner only: a plain teacher gets no fee figures and no fee-summary link.
    const seesFees = ['admin', 'owner'].includes(req.teacher.role);
    if (!seesFees) delete safeStudent.monthlyFee;
    res.json({
      student: safeStudent,
      links: seesFees ? { report: `/public/report/${student._id}/${sid}`, feeSummary: `/public/fee-summary/${student._id}/${sid}` } : { report: `/public/report/${student._id}/${sid}` },
      recentFees: seesFees ? recentFees : [],
      recentScores,
      attendancePercentage,
      presentDays,
      absentDays,
      totalDays,
      studentRank,
    });
  } catch (err) {
    console.error('Error fetching student profile:', err);
    res.status(500).json({ error: 'Error loading student profile' });
  }
});

// Optional paging for long lists: only when the caller sends ?limit=N (and ?page=N). Without it the full list is returned as before,
// so older app versions keep working.
function pageOf(req, list) {
  const limit = parseInt(req.query.limit, 10);
  if (!(limit > 0)) return { items: list };
  const size = Math.min(limit, 500);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);
  return { items: list.slice((page - 1) * size, page * size), total: list.length, page, pages };
}

router.get('/students/search', require('../../utils/studentSearch'));
router.get('/students/:id/whatsapp', require('../../utils/whatsappMessage'));

router.get('/students', async (req, res) => {
  try {
    const academicYear = /^\d{4}-\d{2}$/.test(String(req.query.year || '')) ? req.query.year : calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const pg = pageOf(req, students);
    res.json({ students: pg.items, ...(pg.total !== undefined ? { total: pg.total, page: pg.page, pages: pg.pages } : {}) });
  } catch (err) {
    res.status(500).json({ error: 'Error loading students' });
  }
});

router.post('/students', validate(createStudentSchema), async (req, res) => {
  try {
    const { batchId, studentName, email, password, mobileNo, monthlyFee } = req.body;
    const studentId = String(req.body.studentId || '').trim().toUpperCase(); // login uppercases what the student types
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();
    
    // Scope to the target batch — studentId is only unique per (studentId, batch),
    // and the same ID legitimately repeats across other batches/years.
    const existing = await User.findOne({ studentId, batch: batchId });
    if (existing) {
      return res.status(400).json({ error: 'Student ID already exists in this batch' });
    }

    // Same rule as the website: with no password given, the mobile number is the default.
    const initialPassword = String(password || require('../../utils/inputClean').cleanMobile(String(mobileNo || '')) || '').trim();
    if (initialPassword.length < 6) return res.status(400).json({ error: 'Give a password of at least 6 characters, or a mobile number to use as the default.' });
    const hashedPassword = await bcrypt.hash(initialPassword, 12);

    const newStudent = new User({
      batch: batchId,
      studentId,
      studentName,
      email,
      password: hashedPassword,
      mobileNo,
      monthlyFee: Number(monthlyFee) || 0
    });
    
    await newStudent.save();
    
    await logAudit(req, { action: 'CREATE', entityType: 'User', entityId: newStudent._id, details: `Added new student: ${studentName}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    const created = newStudent.toObject();
    delete created.password;
    res.json({ success: true, student: created });
  } catch (err) {
    res.status(500).json({ error: 'Error adding student' });
  }
});

// Create New Teacher
router.post('/teachers', requireAdminOnlyApi, validate(createTeacherSchema), async (req, res) => {
  try {
    const { teacherName, teacherId, email, subjects, password } = req.body;
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ error: 'At least one subject is required' });
    }

    const existing = await Teacher.findOne({ $or: [{ email }, { teacherId }] });
    if (existing) {
      return res.status(400).json({ error: 'A teacher with this email or teacher ID already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const newTeacher = new Teacher({
      teacherId,
      teacherName,
      email,
      subjects,
      password: hashedPassword,
    });

    await newTeacher.save();

    await logAudit(req, { action: 'CREATE', entityType: 'Teacher', entityId: newTeacher._id, details: `Added new teacher: ${teacherName}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    const teacherObj = newTeacher.toObject();
    delete teacherObj.password;
    res.json({ success: true, teacher: teacherObj });
  } catch (err) {
    res.status(500).json({ error: 'Error adding teacher' });
  }
});

router.get('/teachers', async (req, res) => {
  try {
    const seesAll = ['admin', 'owner'].includes(req.teacher.role);
    // A plain teacher sees who the staff are (name and role), not their emails, IDs or other details.
    const teachers = await Teacher.find({}).select(seesAll ? '-password' : 'teacherName role subjects').lean();
    res.json({ teachers });
  } catch (err) {
    res.status(500).json({ error: 'Error loading teachers' });
  }
});

router.put('/teachers/:id', requireAdminOnlyApi, async (req, res) => {
  try {
    const { teacherName, email, subjects, password } = req.body;
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Teacher not found" });
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    if (teacherName) teacher.teacherName = teacherName;
    if (email) teacher.email = email;
    if (Array.isArray(subjects) && subjects.length > 0) teacher.subjects = subjects;
    if (password) {
      if (typeof password !== 'string' || password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Password must be 8 to 72 characters.' });
      teacher.password = await bcrypt.hash(password, 12);
    }

    await teacher.save();
    await logAudit(req, { action: 'UPDATE', entityType: 'Teacher', entityId: teacher._id, details: `Updated teacher: ${teacher.teacherName}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    const teacherObj = teacher.toObject();
    delete teacherObj.password;
    res.json({ success: true, teacher: teacherObj });
  } catch (err) {
    res.status(500).json({ error: 'Error updating teacher' });
  }
});

router.delete('/teachers/:id', requireAdminOnlyApi, async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Teacher not found" });
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    // Optional: prevent deleting oneself
    if (teacher._id.toString() === req.teacher._id.toString()) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await Teacher.findByIdAndDelete(req.params.id);
    await logAudit(req, { action: 'DELETE', entityType: 'Teacher', entityId: teacher._id, details: `Deleted teacher: ${teacher.teacherName}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Error deleting teacher' });
  }
});

router.get('/students/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
    const student = await User.findById(req.params.id).populate('batch').lean();
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const studentId = student.studentId;
    const recentFees = await Fee.find({ studentId, status: 'Paid', batch: student.batch._id }).sort({ datePaid: -1 }).lean();
    const recentScores = await Score.find({ studentId, batch: student.batch._id }).sort({ createdAt: -1 }).lean();
    const allAttendanceRecords = await Attendance.find({ 'records.studentId': studentId, batch: student.batch._id }).lean();

    let presentDays = 0, absentDays = 0, totalDays = 0;
    allAttendanceRecords.forEach((dayRecord) => {
      totalDays++;
      const record = dayRecord.records.find((r) => r.studentId === studentId);
      if (record && record.status === 'P') presentDays++;
      if (record && record.status === 'A') absentDays++;
    });
    const attendancePercentage = (presentDays + absentDays) > 0 ? ((presentDays / (presentDays + absentDays)) * 100).toFixed(1) : 0;

    const seesFees = ['admin', 'owner'].includes(req.teacher.role);
    const out = seesFees ? student : Object.assign({}, student);
    if (!seesFees) delete out.monthlyFee;
    res.json({ student: out, recentFees: seesFees ? recentFees : [], recentScores, metrics: { attendancePercentage, presentDays, absentDays, totalDays } });
  } catch (err) {
    res.status(500).json({ error: 'Error loading student profile' });
  }
});

router.delete('/students/:id', requireAdminOnlyApi, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
    const student = await User.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    // Same rule as the website: a student is never erased (their fees, marks and attendance would be left without an owner and
    // the centre's money records would break). "Delete" deactivates; the student can be activated again at any time.
    await User.findByIdAndUpdate(req.params.id, { $set: { isActive: false } });
    await logAudit(req, { action: 'DELETE', entityType: 'User', details: `Deactivated student (delete request from the app): ${student.studentName}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, deactivated: true, message: 'The student was deactivated. Records are kept and the student can be activated again.' });
  } catch (err) {
    res.status(500).json({ error: 'Error deleting student' });
  }
});

// ========== ATTENDANCE MANAGEMENT ==========
router.get('/attendance', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const attendanceRecords = await Attendance.find({ batch: { $in: batchIds } }).lean();

    const attendanceMap = {};
    attendanceRecords.forEach((record) => {
      const dateString = record.date.toISOString().split('T')[0];
      // Merge — one document per batch per date; resetting would drop other batches.
      if (!attendanceMap[dateString]) attendanceMap[dateString] = {};
      (record.records || []).forEach((r) => (attendanceMap[dateString][r.studentId] = r.status));
    });

    res.json({ students, attendance: attendanceMap });
  } catch (err) {
    res.status(500).json({ error: 'Error loading attendance' });
  }
});

// Save Attendance
router.post('/attendance', validate(saveAttendanceSchema), async (req, res) => {
  try {
    const { date, records, batchId } = req.body;
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();
    if (batchId && !mongoose.Types.ObjectId.isValid(batchId)) return res.status(400).json({ success: false, message: 'Invalid batch.' });
    {
      // The day has to fall inside the academic year of the batch (May to April), or the marks land in the wrong year.
      let ayCheck = academicYear;
      if (batchId) { const bt = await Batch.findById(batchId).select('academicYear').lean(); if (!bt) return res.status(404).json({ success: false, message: 'Batch not found.' }); ayCheck = bt.academicYear; }
      if (!require('../../utils/academicYear').dateInAcademicYear(String(date).slice(0, 10), ayCheck)) {
        return res.status(400).json({ success: false, message: `That day is outside the academic year ${ayCheck} (May to April).` });
      }
    }
    if (batchId) {
      let attendance = await Attendance.findOne({ date, batch: batchId });
      if (attendance) {
        attendance.records = records;
      } else {
        attendance = new Attendance({ batch: batchId, date: new Date(date), records });
      }
      await attendance.save();
    } else if (records && records.length > 0) {
      const studentIds = records.map(r => r.studentId);
      // Resolve IDs within this academic year's batches only — IDs repeat across years.
      const yearBatchIds = await Batch.find({ academicYear }).distinct('_id');
      const students = await User.find({ studentId: { $in: studentIds }, batch: { $in: yearBatchIds } }).select('studentId batch').lean();

      const batchGroups = {};
      records.forEach(record => {
        const student = students.find(s => s.studentId === record.studentId);
        if (student && student.batch) {
          const bId = student.batch.toString();
          if (!batchGroups[bId]) batchGroups[bId] = [];
          batchGroups[bId].push(record);
        }
      });

      for (const [bId, batchRecords] of Object.entries(batchGroups)) {
        let attendance = await Attendance.findOne({ date, batch: bId });
        if (attendance) {
          attendance.records = batchRecords;
          await attendance.save();
        } else {
          attendance = new Attendance({ batch: bId, date: new Date(date), records: batchRecords });
          await attendance.save();
        }
      }
    }
    await logAudit(req, { action: 'UPDATE', entityType: 'Attendance', details: `Saved attendance for ${date}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, message: 'Attendance saved successfully!' });
  } catch (err) {
    console.error('Error saving attendance:', err);
    res.status(500).json({ success: false, message: 'Failed to save attendance.' });
  }
});

// ========== FEE MANAGEMENT ==========
router.get('/fees', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const academicYear = /^\d{4}-\d{2}$/.test(String(req.query.year || '')) ? req.query.year : calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const allFees = await Fee.find({ batch: { $in: batchIds } }).populate('batch').lean();
    const batches = await Batch.find({ academicYear }).lean();
    batches.sort(sortBatches);

    const months = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];

    const report = students.map((student) => {
      const studentFees = allFees.filter(f => f.studentId === student.studentId);
      let totalPaid = 0;
      const records = {};
      const naMonths = naMonthSet(studentFees);
      months.forEach((month) => {
        const feeRecord = studentFees.find((f) => f.month === month);
        if (feeRecord && feeRecord.status === NA_STATUS) {
          records[month] = { status: 'NA', reason: feeRecord.naReason || '' };
        } else if (feeRecord) {
          records[month] = { status: 'Paid', amount: feeRecord.amount, datePaid: feeRecord.datePaid, method: feeRecord.method };
          totalPaid += feeRecord.amount;
        } else {
          records[month] = { status: 'Unpaid' };
        }
      });
      const monthlyFee = student.monthlyFee || 0;
      // Same rule as the website and the student's own screen: only months already due, and only those still unpaid.
      const dueMonths = billableMonths(feeController.elapsedMonthsFor(academicYear, months), naMonths);
      const totalDue = monthlyFee * dueMonths.length;
      const balance = dueMonths.filter((m) => records[m].status !== 'Paid').length * monthlyFee;
      return {
        _id: student._id, studentName: student.studentName, studentId: student.studentId,
        standard: student.batch ? student.batch.name : 'Unknown', records, totalPaid, totalDue, balance,
        yearTotal: monthlyFee * billableMonths(months, naMonths).length,
      };
    });

    const pg = pageOf(req, report);
    res.json({ report: pg.items, months, batches, ...(pg.total !== undefined ? { total: pg.total, page: pg.page, pages: pg.pages } : {}) });
  } catch (err) {
    res.status(500).json({ error: 'Error loading fees' });
  }
});

// Collect Fee
router.post('/fees', requireAdminOrOwnerApi, validate(createFeeSchema), async (req, res) => {
  try {
    const { studentId, batchId, amount, month, method, datePaid } = req.body;
    const studentObj = await User.findById(studentId).populate('batch');
    if (!studentObj) return res.status(404).json({ error: 'Student not found' });

    // Default to the student's own batch — clients may not know it (e.g. the mobile fee list spans batches).
    const batchValue = batchId || (studentObj.batch && studentObj.batch._id);
    // The year of the month comes from the batch's academic year, not from the phone's clock.
    const batchDoc = await Batch.findById(batchValue).select('academicYear').lean();
    const year = require('../../utils/feeHelpers').feeYearForMonth(month, batchDoc && batchDoc.academicYear);

    const existingFee = await Fee.findOne({ studentId: studentObj.studentId, month, year, batch: batchValue });
    if (existingFee) return res.status(400).json({ error: 'Fee already exists for this month' });

    const fee = new Fee({
      studentId: studentObj.studentId, studentName: studentObj.studentName,
      studentEmail: studentObj.email || '', userRef: studentObj._id,
      batch: batchValue, amount, month, year, method, datePaid, status: 'Paid'
    });
    await fee.save();
    // Same emailed receipt as a fee recorded on the website.
    if (studentObj.email && Number(amount) > 0) {
      require('../../utils/emailService').sendFeeReceipt(studentObj.email, studentObj.studentName, month, year, amount, {
        fee: fee.toObject(), student: studentObj.toObject ? studentObj.toObject() : studentObj
      }).catch(err => console.error('Error sending fee receipt email:', err));
    }
    const academicYear = calculateCurrentAcademicYear();
    await logAudit(req, { action: 'CREATE', entityType: 'Fee', entityId: fee._id, details: `Fee collected for ${studentObj.studentName} (${month} ${year}): ₹${amount}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, fee });
  } catch (err) {
    res.status(500).json({ error: 'Error adding fee' });
  }
});

// ========== TEST MANAGEMENT ==========
router.get('/tests', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const rawTests = await Test.find({ batch: { $in: batchIds } }).populate('batch').sort({ testDate: -1 }).lean();
    // htmlContent can be large: send a flag plus the signed-link token instead of every paper's HTML.
    const tests = rawTests.map(({ htmlContent, ...t }) => ({ ...t, hasPaper: !!(t.questionPaper || htmlContent), sig: require('../../utils/hashUtils').signId(t._id), staffSig: require('../../utils/paperLock').staffSig(t._id) }));
    res.json({ tests });
  } catch (err) {
    res.status(500).json({ error: 'Error loading tests' });
  }
});

// Create New Test
// The app has sent both naming styles over time (batchId/batch, testName/subject, testType/topic);
// accept either, then use the same code as the website so both create tests identically.
router.post('/tests', upload.single('questionPaperFile'), require('../../middlewares/batchContext').loadBatches, (req, res, next) => {
  const b = req.body || {};
  b.batchId = b.batchId || b.batch;
  b.testName = b.testName || [b.subject, b.testType].filter(Boolean).join(' ') || undefined;
  b.topic = b.topic || b.testType;
  if (!b.questionPaperLink && !b.htmlContent && !req.file) {
    // Phone app tests can be created without a paper: store a placeholder so the test still exists.
    b.htmlContent = '<p>No question paper attached.</p>';
  }
  if (!b.batchId || !b.testName || !b.testDate || !b.subject) {
    return res.status(400).json({ success: false, error: 'batchId, subject, testDate and a test name are required' });
  }
  next();
}, testController.processAddTest);

router.get('/tests/:batchId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.batchId)) return res.status(400).json({ error: 'Invalid batch' });
    const tests = await Test.find({ batch: req.params.batchId }).sort({ testDate: -1 }).lean();
    res.json({ tests });
  } catch (err) {
    res.status(500).json({ error: 'Error loading tests' });
  }
});

router.get('/scores/:batchId/:testId', async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.batchId)) return res.status(404).json({ error: "Invalid batch ID" });
    const students = await User.find({ batch: req.params.batchId }).lean();
    students.sort(sortStudentsByBatchAndId);
    const scores = await Score.find({ batch: req.params.batchId, testId: req.params.testId }).lean();
    const test = await Test.findById(req.params.testId).lean();
    res.json({ students, scores, test });
  } catch (err) {
    res.status(500).json({ error: 'Error loading scores' });
  }
});

// Accepts { scores: [{ studentId, score }] } (older app builds send marksObtained instead).
router.post('/scores/:testId', require('../../middlewares/batchContext').loadBatches, (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.testId)) return res.status(404).json({ error: 'Test not found' });
  const rows = Array.isArray(req.body.scores) ? req.body.scores : [];
  req.body = {
    testId: req.params.testId,
    scores: rows.map(r => {
      const raw = r.score !== undefined ? r.score : r.marksObtained;
      const n = raw === '' || raw === null || raw === undefined ? null : Number(raw);
      return { studentId: r.studentId, score: Number.isNaN(n) ? -1 : n };
    })
  };
  next();
}, testController.apiSaveScores);

// ========== TIMETABLE ==========
router.get('/timetable', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const entries = await ExamTimetable.find({ batch: { $in: batchIds } }).populate('batch').sort({ examDate: 1 }).lean();
    res.json({ entries });
  } catch (err) {
    res.status(500).json({ error: 'Error loading timetable' });
  }
});

router.post('/timetable', async (req, res) => {
  try {
    const { batchId, examDate, subject, examType, chapters } = req.body;
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();
    
    if (!batchId || !examDate || !subject) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (!mongoose.Types.ObjectId.isValid(String(batchId))) return res.status(400).json({ error: 'Choose a valid batch' });
    if (Number.isNaN(new Date(examDate).getTime())) return res.status(400).json({ error: 'Choose a valid exam date' });

    const entry = new ExamTimetable({
      batch: batchId,
      examDate: new Date(examDate),
      subject,
      examType: examType || 'Class Test',
      chapters: chapters || 'All',
      addedBy: 'teacher',
      addedById: String(req.teacher._id),
      addedByName: req.teacher.teacherName,
    });
    await entry.save();
    
    await logAudit(req, { action: 'CREATE', entityType: 'ExamTimetable', entityId: entry._id, details: `Added exam timetable for ${subject}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, entry });
  } catch (err) {
    res.status(500).json({ error: 'Error adding timetable entry' });
  }
});

// ========== SYLLABUS ==========
router.get('/syllabus', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear, isActive: true }).distinct('_id');
    const records = await Syllabus.find({ batch: { $in: batchIds } }).populate('batch').lean();
    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: 'Error loading syllabus' });
  }
});

router.post('/syllabus/update', async (req, res) => {
  try {
    const { batchId, subject, chapterNo, status } = req.body;

    if (!batchId || !subject || !chapterNo || !status) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    let record = await Syllabus.findOne({ batch: batchId, subject: subject });
    
    if (!record) {
      record = new Syllabus({
        batch: batchId,
        subject: subject,
        chapterStatuses: {}
      });
    }

    if (!record.chapterStatuses) {
      record.chapterStatuses = new Map();
    }
    
    record.chapterStatuses.set(chapterNo.toString(), status);

    await record.save();

    await logAudit(req, {
      action: 'UPDATE',
      entityType: 'Syllabus',
      entityId: record._id,
      details: `Marked ${subject} chapter ${chapterNo} as ${status} (mobile app)`,
      academicYear: calculateCurrentAcademicYear(),
      performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId,
      userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'
    });

    res.json({ success: true, message: "Status updated." });
  } catch (err) {
    console.error("Error updating chapter status:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// ========== STUDY MATERIALS ==========
router.get('/materials', async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const materials = await StudyMaterial.find({ batch: { $in: batchIds } }).populate('batch').sort({ createdAt: -1 }).lean();
    res.json({ materials });
  } catch (err) {
    res.status(500).json({ error: 'Error loading materials' });
  }
});

router.post('/materials', upload.single('file'), async (req, res) => {
  try {
    const { batchId, subject, materialType, description, link } = req.body;
    const academicYear = req.body.academicYear || calculateCurrentAcademicYear();
    
    if (!batchId || !subject || !materialType) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (!mongoose.Types.ObjectId.isValid(String(batchId))) return res.status(400).json({ error: "Choose a valid batch" });

    let filePath = link ? link.trim() : null;
    if (req.file) {
      const uploadRes = await uploadToCloudinary(req.file.buffer, "study-materials");
      filePath = uploadRes.secure_url;
    }

    if (!filePath || (!req.file && !require('../../utils/inputClean').cleanUrl(filePath))) {
      return res.status(400).json({ error: "Please provide a valid link (starting with http:// or https://) or upload a file for the material" });
    }

    const material = new StudyMaterial({
      batch: batchId,
      subject,
      materialType,
      description: description || '',
      filePath: filePath
    });

    await material.save();
    
    await logAudit(req, { action: 'CREATE', entityType: 'StudyMaterial', entityId: material._id, details: `Added study material for ${subject}`, academicYear , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, material });
  } catch (err) {
    console.error('Error adding study material:', err);
    res.status(500).json({ error: 'Error adding study material' });
  }
});

// ========== REPORTS ==========
router.get('/reports/revenue', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const months = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];
    const fees = await Fee.find({ status: 'Paid', batch: { $in: batchIds } }).populate('batch').lean();

    const monthlyRevenue = {};
    const methodStats = { Cash: 0, UPI: 0, Razorpay: 0 };
    let totalRevenue = 0;
    months.forEach((m) => { monthlyRevenue[m] = 0; });
    fees.forEach((fee) => {
      if (monthlyRevenue[fee.month] !== undefined) monthlyRevenue[fee.month] += fee.amount;
      if (methodStats[fee.method] !== undefined) methodStats[fee.method]++;
      totalRevenue += fee.amount;
    });

    res.json({ monthlyRevenue, totalRevenue, paymentCount: fees.length, methodStats });
  } catch (err) {
    res.status(500).json({ error: 'Error loading revenue report' });
  }
});

router.get('/reports/audit', requireAdminOnlyApi, async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const logs = await AuditLog.find({ academicYear }).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: 'Error loading audit logs' });
  }
});

router.get('/reports/communications', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const logs = await EmailLog.find({ academicYear }).sort({ dateSent: -1 }).limit(50).lean();
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: 'Error loading communication logs' });
  }
});

// ========== DEFAULTERS ==========
router.get('/defaulters/fees', requireAdminOrOwnerApi, async (req, res) => {
  try {
    // Only a real academic year ("2026-27") counts; older app versions send the calendar year here.
    const academicYear = /^\d{4}-\d{2}$/.test(String(req.query.year || '')) ? req.query.year : calculateCurrentAcademicYear();
    const { month } = req.query; // e.g. "January"

    if (!month) return res.status(400).json({ error: 'Month is required' });

    // A month that is not due yet has no defaulters.
    const allMonths = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];
    const elapsed = feeController.elapsedMonthsFor(academicYear, allMonths);
    if (!elapsed.includes(month)) return res.json({ defaulters: [] });

    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const allStudents = await User.find({ batch: { $in: batchIds }, isActive: { $ne: false } }).populate('batch').lean();

    // Paid and N/A both settle a month (N/A means it was never owed). Batch matters: IDs repeat across batches.
    const settledFees = await Fee.find({ status: { $in: ['Paid', NA_STATUS] }, batch: { $in: batchIds } }).lean();
    const settled = new Map();
    for (const f of settledFees) {
      const k = f.studentId + '|' + String(f.batch);
      if (!settled.has(k)) settled.set(k, new Set());
      settled.get(k).add(f.month);
    }
    const sign = require('../../utils/hashUtils').signId;

    const defaulters = [];
    for (const s of allStudents) {
      const set = settled.get(s.studentId + '|' + String(s.batch && s.batch._id)) || new Set();
      if (set.has(month)) continue;
      const unpaidMonths = elapsed.filter((m) => !set.has(m));
      defaulters.push({
        id: s._id, sig: sign(String(s._id)), studentId: s.studentId, studentName: s.studentName, mobileNo: s.mobileNo,
        standard: s.batch ? s.batch.name : 'Unknown', unpaidMonths, balance: unpaidMonths.length * (s.monthlyFee || 0),
      });
    }
    res.json({ defaulters });
  } catch (err) {
    res.status(500).json({ error: 'Error loading fee defaulters' });
  }
});

// ========== BULK & PDF ROUTES (MAPPED TO CONTROLLERS) ==========

// Bulk save students
// Wait, processBulkSaveStudents relies on req.body being an array, which it will be.
// We need to inject req.viewingYear for some controllers if they rely on it.
// Express 5 leaves req.body undefined on bodyless requests (e.g. GET), so guard the read.
router.use((req, res, next) => {
  // Only a real academic year ("2026-27") counts. Some screens send a plain calendar year (?year=2026) for a month view,
  // and treating that as an academic year found no batches and returned empty lists.
  const isAcademicYear = (v) => /^\d{4}-\d{2}$/.test(String(v || ''));
  req.viewingYear = [req.query.year, req.body && req.body.academicYear].find(isAcademicYear) || calculateCurrentAcademicYear();
  next();
});
// Controllers below also read req.viewingBatches / req.currentBatches (e.g. bulk student save).
router.use(require('../../middlewares/batchContext').loadBatches);

router.post('/students/bulk', async (req, res, next) => {
  // Mock the web flash/redirect behavior to return JSON instead
  const originalRedirect = res.redirect;
  const originalRender = res.render;
  res.redirect = (path) => res.json({ success: true });
  res.render = (view, data) => res.json({ success: false, error: data.error || 'Failed' });
  req.flash = (type, msg) => { if (type === 'error') res.json({ success: false, error: msg }); };
  try {
    await studentController.processBulkSaveStudents(req, res, next);
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ success: false, error: err.message });
  }
});

// Edit study material metadata or replace its file/link (same controller as the web dashboard)
router.put('/materials/:id', upload.single('file'), resourceController.processStudyMaterialUpdate);

// Repost previous-year materials into the matching current-year batch
router.post('/materials/repost-single/:id', resourceController.repostSingleMaterial);
router.post('/materials/repost-multiple', resourceController.repostMultipleMaterials);

// Consolidated class-wise score matrix (same shape the web dashboard consumes)
router.get('/scores/consolidated', testController.apiConsolidatedScores);

// PDF Downloads
router.get('/students/directory/pdf', studentController.printStudentDirectory);
router.get('/students/report/:id/pdf', studentController.generateStudentReport);
router.get('/fees/sheet/pdf', requireAdminOrOwnerApi, feeController.downloadFeeCollectionSheet);
router.get('/fees/defaulters/pdf', requireAdminOrOwnerApi, feeController.downloadFeeDefaulters);
router.get('/attendance/defaulters/pdf/:year/:month', attendanceController.downloadDefaulters);

router.get('/defaulters/attendance', async (req, res) => {
  try {
    const academicYear = calculateCurrentAcademicYear();
    const { month } = req.query; // numeric month 1-12

    if (!month || !/^(0?[1-9]|1[0-2])$/.test(String(month))) {
      return res.status(400).json({ error: 'Month (numeric 1-12) is required' });
    }
    // The academic year runs May to April, so May-December belong to its first calendar year and January-April to the next.
    // The app sends the current calendar year, which is wrong for the earlier months in January-April, so work it out here.
    const startYear = parseInt(academicYear.split('-')[0], 10);
    const year = String(parseInt(month, 10) >= 5 ? startYear : startYear + 1);

    const startDate = new Date(`${year}-${String(month).padStart(2, '0')}-01`);
    const endDate = new Date(Date.UTC(Number(year), parseInt(month), 0));

    const batchIds = await Batch.find({ academicYear }).distinct('_id');
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    const attendanceDocs = await Attendance.find({
      date: {
        $gte: startDate.toISOString().split('T')[0],
        $lte: endDate.toISOString().split('T')[0],
      },
      batch: { $in: batchIds },
    }).lean();

    const stats = {};
    students.forEach((s) => {
      stats[s.studentId] = {
        studentId: s.studentId,
        studentName: s.studentName,
        standard: s.batch ? s.batch.name : 'Unknown',
        mobileNo: s.mobileNo,
        present: 0,
        absent: 0,
        total: 0,
        percentage: 0,
      };
    });

    attendanceDocs.forEach((doc) => {
      (doc.records || []).forEach((r) => {
        if (stats[r.studentId]) {
          if (r.status === 'P') stats[r.studentId].present++;
          if (r.status === 'A') stats[r.studentId].absent++;
          stats[r.studentId].total++;
        }
      });
    });

    const defaulters = Object.values(stats)
      .map((s) => {
        s.percentage = (s.present + s.absent) > 0 ? (s.present / (s.present + s.absent)) * 100 : 0;
        return s;
      })
      .filter((s) => (s.present + s.absent) > 0 && s.percentage < 75) // nobody is a defaulter for a month with nothing marked
      .sort((a, b) => Number(a.percentage) - Number(b.percentage));

    res.json({ defaulters });
  } catch (err) {
    console.error('Attendance defaulters API error:', err);
    res.status(500).json({ error: 'Error loading attendance defaulters' });
  }
});

// ========== AI GENERATION ==========
// Same Gemini-backed generator the web dashboard uses (controllers/teacher/testController.generatePaperAI).
// Requires contextText (textbook excerpt/questions); returns { success, html }.
router.post('/ai/generate_paper', (req, res, next) => {
  testController.generatePaperAI(req, res, next);
});

// ========== EDIT & DELETE ENDPOINTS ==========

// Edit Student
router.put('/students/:id', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const { studentName, mobileNo, monthlyFee, email, batchId, isActive, password } = req.body;
    // Login upper-cases what is typed, so an ID stored in lower case could never match.
    const studentId = req.body.studentId === undefined ? undefined : String(req.body.studentId).trim().toUpperCase();
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
    const student = await User.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    const before = { _id: student._id, studentId: student.studentId, batch: student.batch, studentName: student.studentName };
    if (studentName !== undefined && String(studentName).trim().length < 2) return res.status(400).json({ error: 'Student name is required.' });
    if (mobileNo && !/^[0-9 +()-]{10,15}$/.test(String(mobileNo).trim())) return res.status(400).json({ error: 'Enter a valid mobile number.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (monthlyFee !== undefined && !(Number.isFinite(Number(monthlyFee)) && Number(monthlyFee) >= 0 && Number(monthlyFee) <= 1000000)) return res.status(400).json({ error: 'Monthly fee must be a number between 0 and 1,000,000.' });
    if (batchId && !mongoose.Types.ObjectId.isValid(batchId)) return res.status(400).json({ error: 'Invalid batch.' });
    if (password && String(password).trim().length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (password && String(password).trim() !== '') {
      student.password = await bcrypt.hash(String(password).trim(), 12);
    }
    if (studentId && studentId !== student.studentId) {
      const targetBatch = batchId || student.batch;
      const clash = await User.findOne({ studentId, batch: targetBatch, _id: { $ne: student._id } });
      if (clash) return res.status(400).json({ error: 'Student ID already exists in this batch.' });
      student.studentId = studentId;
    }
    if (studentName) student.studentName = studentName;
    if (mobileNo) student.mobileNo = mobileNo;
    if (monthlyFee !== undefined) student.monthlyFee = monthlyFee;
    if (email !== undefined) student.email = email;
    if (batchId) student.batch = batchId;
    if (typeof isActive === 'boolean') student.isActive = isActive;
    await student.save();
    await require('../../utils/studentRecords').migrateStudentRecords(before, student);
    await logAudit(req, { action: 'UPDATE', entityType: 'User', entityId: student._id, details: `Updated student: ${student.studentName}${typeof isActive === 'boolean' ? ` (${isActive ? 'Active' : 'Inactive'})` : ''}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, student });
  } catch (err) {
    res.status(500).json({ error: 'Error updating student' });
  }
});

// Toggle student active status (mirrors web POST /teacher/toggle_active/:id)
router.post('/students/:id/toggle-active', requireAdminOrOwnerApi, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Student not found' });
    const student = await User.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    student.isActive = !student.isActive;
    await student.save();
    await logAudit(req, { action: 'UPDATE', entityType: 'User', entityId: student._id, details: `Toggled active status for ${student.studentName} to ${student.isActive ? 'Active' : 'Inactive'}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, isActive: student.isActive });
  } catch (err) {
    res.status(500).json({ error: 'Error toggling status' });
  }
});

// Edit/Delete Test
// Lock / unlock a test's question paper for students (same rules as the website).
router.post('/tests/:id/lock', require('../../middlewares/batchContext').loadBatches, (req, res, next) => { req.viewingYear = req.viewingYear || calculateCurrentAcademicYear(); next(); }, testController.processPaperLock);

router.put('/tests/:id', async (req, res) => {
  try {
    const { subject, testDate, totalMarks } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Test not found' });
    const test = await Test.findById(req.params.id);
    if (!test) return res.status(404).json({ error: 'Test not found' });
    if (subject) test.subject = subject;
    if (testDate) test.testDate = new Date(testDate);
    if (totalMarks) {
      if (!(Number(totalMarks) >= 1)) return res.status(400).json({ error: 'Total marks must be at least 1.' });
      const mk = require('../../utils/testMarks');
      const n = await mk.marksAbove(test._id, Number(totalMarks));
      if (n) return res.status(400).json({ error: mk.tooLowMessage(n, Number(totalMarks)) });
      test.totalMarks = Number(totalMarks);
    }
    await test.save();
    await logAudit(req, { action: 'UPDATE', entityType: 'Test', entityId: test._id, details: `Updated test: ${test.subject}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, test });
  } catch (err) {
    res.status(500).json({ error: 'Error updating test' });
  }
});

router.delete('/tests/:id', require('../../middlewares/batchContext').loadBatches, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Test not found' });
    const test = await Test.findById(req.params.id);
    if (!test) return res.status(404).json({ error: 'Test not found' });
    if (!(req.viewingBatches || []).map(String).includes(String(test.batch))) return res.status(403).json({ error: 'Not authorized for this batch' });
    await Score.deleteMany({ testId: test._id });
    await Test.findByIdAndDelete(req.params.id);
    await User.recalculatePoints(test.batch);
    await logAudit(req, { action: 'DELETE', entityType: 'Test', details: `Deleted test: ${test.subject}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Error deleting test' });
  }
});

// Edit/Delete Timetable
router.put('/timetable/:id', async (req, res) => {
  try {
    const { subject, examDate, examType, chapters } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Timetable entry not found' });
    const entry = await ExamTimetable.findById(req.params.id);
    if (!entry) return res.status(404).json({ error: 'Timetable entry not found' });
    if (subject) entry.subject = subject;
    if (examDate) entry.examDate = new Date(examDate);
    if (examType) entry.examType = examType;
    if (chapters) entry.chapters = chapters;
    await entry.save();
    await logAudit(req, { action: 'UPDATE', entityType: 'ExamTimetable', entityId: entry._id, details: `Updated timetable: ${entry.subject}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true, entry });
  } catch (err) {
    res.status(500).json({ error: 'Error updating timetable' });
  }
});

router.delete('/timetable/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Timetable entry not found' });
    const entry = await ExamTimetable.findById(req.params.id);
    if (!entry) return res.status(404).json({ error: 'Timetable entry not found' });
    await ExamTimetable.findByIdAndDelete(req.params.id);
    await logAudit(req, { action: 'DELETE', entityType: 'ExamTimetable', details: `Deleted timetable: ${entry.subject}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Error deleting timetable' });
  }
});

// Delete Material
router.delete('/materials/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Material not found' });
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) return res.status(404).json({ error: 'Material not found' });
    await StudyMaterial.findByIdAndDelete(req.params.id);
    await logAudit(req, { action: 'DELETE', entityType: 'StudyMaterial', details: `Deleted material: ${material.subject}`, academicYear: calculateCurrentAcademicYear() , performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId, userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Error deleting material' });
  }
});

// ========== BULK ATTENDANCE ==========
router.get('/bulk_attendance', async (req, res) => {
  try {
    // Months of the academic year only (May to April); the calendar year follows from the academic year, not from the request.
    const cur = require('../../utils/academicYear').resolveAcademicMonth(req.viewingYear, req.query.month);
    const selectedMonth = cur.month;
    const selectedYear = cur.year;

    const students = await User.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    
    const numDays = new Date(selectedYear, selectedMonth, 0).getDate();
    const daysArray = [];
    for (let d = 1; d <= numDays; d++) {
      daysArray.push(`${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }

    const startDateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
    const endDateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(numDays).padStart(2, '0')}`;

    const attendanceRecords = await Attendance.find({
      batch: { $in: req.viewingBatches },
      date: {
        $gte: new Date(startDateStr),
        $lte: new Date(endDateStr)
      }
    }).lean();

    const attendanceMap = {};
    daysArray.forEach(date => { attendanceMap[date] = {}; });

    attendanceRecords.forEach(record => {
      const dateStr = record.date.toISOString().split('T')[0];
      if (attendanceMap[dateStr]) {
        (record.records || []).forEach(r => {
          attendanceMap[dateStr][r.studentId] = r.status;
        });
      }
    });

    res.json({
      students: students.map(s => ({
        studentId: s.studentId,
        studentName: s.studentName,
        isActive: s.isActive !== false,
        batch: s.batch?._id || s.batch
      })),
      daysArray,
      attendanceMap,
      selectedMonth,
      selectedYear,
      prev: cur.prev ? { month: cur.prev.month, year: cur.prev.year } : null,
      next: cur.next ? { month: cur.next.month, year: cur.next.year } : null
    });
  } catch (err) {
    console.error('Bulk attendance error:', err);
    res.status(500).json({ error: 'Failed to fetch bulk attendance' });
  }
});

router.post('/bulk_save_attendance', async (req, res) => {
  try {
    const { attendanceData } = req.body;
    if (!attendanceData) return res.status(400).json({ error: 'Missing data' });

    for (const [dateStr, records] of Object.entries(attendanceData)) {
      const recordsByBatch = {};
      for (const r of records) {
        // "" means the mark was cleared; P, A and H are the only real marks.
        if (!r || !['P', 'A', 'H', ''].includes(r.status) || !mongoose.Types.ObjectId.isValid(String(r.batch))) continue;
        if (!recordsByBatch[r.batch]) recordsByBatch[r.batch] = [];
        recordsByBatch[r.batch].push(r);
      }

      for (const [batchId, batchRecords] of Object.entries(recordsByBatch)) {
        let attendance = await Attendance.findOne({ date: new Date(dateStr), batch: batchId });
        if (attendance) {
          batchRecords.forEach(newRecord => {
            const existingIndex = attendance.records.findIndex(r => r.studentId === newRecord.studentId);
            if (newRecord.status === '') {
              if (existingIndex !== -1) attendance.records.splice(existingIndex, 1); // cleared: the saved mark is removed
            } else if (existingIndex !== -1) {
              attendance.records[existingIndex].status = newRecord.status;
            } else {
              attendance.records.push(newRecord);
            }
          });
        } else {
          const toAdd = batchRecords.filter(r => r.status !== '');
          if (!toAdd.length) continue;
          attendance = new Attendance({ batch: batchId, date: new Date(dateStr), records: toAdd });
        }
        if (attendance.records.length === 0) await Attendance.deleteOne({ _id: attendance._id });
        else await attendance.save();
      }
    }

    await logAudit(req, {
      action: 'BULK_UPDATE',
      entityType: 'Attendance',
      details: 'Bulk saved attendance records (mobile app)',
      academicYear: calculateCurrentAcademicYear(),
      performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId,
      userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'
    });

    res.json({ success: true });
  } catch (err) {
    console.error('Bulk save attendance error:', err);
    res.status(500).json({ error: 'Failed to save attendance' });
  }
});

// ========== BULK FEES ==========
router.get('/bulk_fees', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const academicYear = req.query.year || calculateCurrentAcademicYear();
    const students = await User.find({ batch: { $in: req.viewingBatches } }).lean();
    const fees = await Fee.find({ batch: { $in: req.viewingBatches }, status: { $in: ['Paid', NA_STATUS] } }).lean();

    const months = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];
    const feeMap = {};

    students.forEach(s => { feeMap[s.studentId] = {}; });
    fees.forEach(f => {
      if (feeMap[f.studentId]) {
        feeMap[f.studentId][f.month] = {
          status: f.status,
          amount: f.amount,
          method: f.method,
          datePaid: f.datePaid
        };
      }
    });

    res.json({
      students: students.map(s => ({
        studentId: s.studentId,
        studentName: s.studentName,
        monthlyFee: s.monthlyFee || 0,
        standard: s.batch ? s.batch.toString() : 'Unknown'
      })),
      months,
      feeMap,
      selectedYear: parseInt(academicYear.split('-')[0])
    });
  } catch (err) {
    console.error('Bulk fees error:', err);
    res.status(500).json({ error: 'Failed to fetch bulk fees' });
  }
});

router.post('/bulk_save', requireAdminOrOwnerApi, async (req, res) => {
  try {
    const { updates } = req.body || {};
    if (!Array.isArray(updates) || updates.length > 2000) return res.status(400).json({ error: 'Missing updates array' });

    // Same validated, batch-scoped logic as the web grid (controllers/teacher/feeController.js).
    const feeController = require('../../controllers/teacher/feeController');
    const r = await feeController.applyBulkFeeUpdates(updates, req.viewingBatches);
    if (!r.ok) return res.status(400).json({ error: `Nothing was saved. ${r.errors.slice(0, 5).join('; ')}` });

    await logAudit(req, {
      action: 'BULK_UPDATE',
      entityType: 'Fee',
      details: feeController.bulkFeeAuditText(r, ' (mobile app)'),
      academicYear: req.viewingYear || calculateCurrentAcademicYear(),
      performedBy: req.teacher.teacherName, performedById: req.teacher.teacherId,
      userRole: req.teacher.role ? (req.teacher.role.charAt(0).toUpperCase() + req.teacher.role.slice(1)) : 'Teacher'
    });

    res.json({ success: true, saved: r.saved.length, deleted: r.deleted.length, skipped: r.skipped });
  } catch (err) {
    console.error('Bulk save fees error:', err);
    res.status(500).json({ error: 'Failed to save bulk fees' });
  }
});

module.exports = router;
