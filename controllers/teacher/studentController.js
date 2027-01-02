const mongoose = require("mongoose");
const User = require("../../models/User");
const Batch = require("../../models/Batch");
const Fee = require("../../models/Fee");
const Score = require("../../models/Score");
const Attendance = require("../../models/Attendance");
const bcrypt = require("bcrypt");
const archiver = require("archiver");
const PDFDocument = require("pdfkit");
const { uploadToCloudinary } = require("../../utils/upload");
const { generateStudentReportPDF, drawStudentReport, generateStudentDirectoryPDF } = require("../../utils/pdfUtils");
const { sortStudentsByBatchAndId, sortBatches } = require("../../utils/sortHelpers");
const { logAudit } = require("../../utils/auditService");
const crypto = require("crypto");
const { renderError } = require("../../utils/renderError");
const { NA_STATUS } = require("../../utils/feeHelpers");
const Syllabus = require("../../models/Syllabus");
const StudentSyllabusProgress = require("../../models/StudentSyllabusProgress");

// A student who joins after the academic year has already started shouldn't show
// as owing fees for months before they enrolled, or be marked absent for tests
// that happened before they existed -- this backfills "N/A" fee records and
// null-score (shown as Absent) test records for every month/test strictly before
// their admission date. Shared by both the single Add Student form and Bulk Add.
async function backfillMidYearStudent({ studentId, studentName, userRef, batch, admissionDate }) {
  if (!batch || !admissionDate) return;

  const Test = require("../../models/Test");
  const pastTests = await Test.find({ batch: batch._id, testDate: { $lt: admissionDate } }).lean();
  if (pastTests.length > 0) {
    // updateOne + upsert, not insertOne: the Score schema requires a number, but "absent" is stored as
    // null (the same way saving a blank mark does), and insertOne would reject it after the student exists.
    const scoreOps = pastTests.map(test => ({
      updateOne: {
        filter: { studentId, testId: test._id },
        update: { $setOnInsert: {
          studentName,
          userRef,
          batch: batch._id,
          testName: test.testName,
          score: null, // Platform marks absent as null
          percentage: 0
        } },
        upsert: true
      }
    }));
    await Score.bulkWrite(scoreOps);
  }

  const { ACADEMIC_MONTHS } = require("../../utils/constants");
  const { feeYearForMonth } = require("../../utils/feeHelpers");

  const admissionMonthName = admissionDate.toLocaleString('en-US', { month: 'long', timeZone: 'Asia/Kolkata' });
  const admissionMonthIndex = ACADEMIC_MONTHS.indexOf(admissionMonthName);

  if (admissionMonthIndex > 0) {
    const pastMonths = ACADEMIC_MONTHS.slice(0, admissionMonthIndex);
    const feeOps = pastMonths.map(month => ({
      insertOne: {
        document: {
          studentId,
          studentName,
          userRef,
          batch: batch._id,
          month,
          year: feeYearForMonth(month, batch.academicYear),
          amount: 0,
          status: "NA",
          naReason: "Joined mid-year"
        }
      }
    }));
    await Fee.bulkWrite(feeOps);
  }
}

exports.renderManageStudents = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear }).lean();
    batches.sort(sortBatches);

    const students = await User.find({ batch: { $in: req.viewingBatches } })
      .populate('batch')
      .lean();

    students.sort(sortStudentsByBatchAndId);

    res.render("teacher/manage_students", { students, batches });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error loading students");
  }
};

exports.renderAddStudent = async (req, res) => {
  res.redirect("/teacher/manage_students?action=add");
};

exports.processAddStudent = async (req, res) => {
  try {
    const {
      batchId,
      studentId: rawStudentId,
      studentName,
      email,
      password,
      mobileNo,
      monthlyFee,
      admissionDate,
      session,
    } = req.body;
    const studentId = String(rawStudentId || "").trim().toUpperCase(); // login uppercases what the student types
    // The default password is the mobile number, and the saved mobile number is the cleaned one,
    // so hash the cleaned form or the student could not log in with the number on file.
    const { cleanMobile } = require("../../utils/inputClean");
    const initialPassword = (!password || String(password).trim() === String(mobileNo || '').trim()) ? cleanMobile(String(mobileNo || '')) : password;
    if (!initialPassword || String(initialPassword).length < 6) return renderError(req, res, 400, "Enter a password of at least 6 characters, or a valid mobile number to use as the password.");
    const hashedPassword = await bcrypt.hash(initialPassword, 12);

    let profilePhotoUrl = null;
    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "student-profiles");
      profilePhotoUrl = result.secure_url;
    }

    const parsedAdmissionDate = admissionDate ? new Date(admissionDate) : new Date();

    const newStudent = new User({
      batch: batchId,
      studentId,
      studentName,
      email,
      password: hashedPassword,
      mobileNo,
      monthlyFee,
      session: session || "NA",
      profilePhoto: profilePhotoUrl,
      admissionDate: parsedAdmissionDate,
    });
    await newStudent.save();

    // Automation Logic
    const batch = await Batch.findById(batchId);
    if (batch) {
      await backfillMidYearStudent({
        studentId,
        studentName,
        userRef: newStudent._id,
        batch,
        admissionDate: parsedAdmissionDate,
      });
    }

    await logAudit(req, {
      action: "CREATE",
      entityType: "User",
      entityId: newStudent._id,
      details: `Added new student: ${studentName} (${studentId}) with automated backfill`,
      academicYear: req.viewingYear
    });
    res.redirect("/teacher/manage_students");
  } catch (err) {
    const known = require("../../utils/dbErrors").friendlyDbError(err, "student");
    if (known) return renderError(req, res, known.status, known.message);
    console.error(err);
    renderError(req, res, 500, "Failed to add student");
  }
};

exports.renderEditProfile = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Student not found");
    const student = await User.findById(req.params.id).lean();
    if (!student) return renderError(req, res, 404, "Student not found");
    const batches = await Batch.find({ academicYear: req.viewingYear }).lean();
    batches.sort(sortBatches);
    res.render("teacher/edit_profile", { student, batches });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error loading student");
  }
};

exports.processEditProfile = async (req, res) => {
  try {
    const { studentName, batchId, mobileNo, monthlyFee, email, admissionDate, session } = req.body;
    const studentId = req.body.studentId ? String(req.body.studentId).trim().toUpperCase() : req.body.studentId;
    const updateData = { studentName, batch: batchId, mobileNo, monthlyFee, email };
    if (session) updateData.session = session;
    
    if (admissionDate) {
      updateData.admissionDate = new Date(admissionDate);
    }

    if (studentId) {
      const existingStudent = await User.findOne({ studentId, batch: batchId, _id: { $ne: req.params.id } });
      if (existingStudent) {
        return renderError(req, res, 400, "Student ID already exists in this batch");
      }
      updateData.studentId = studentId;
    }

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, "student-profiles");
      updateData.profilePhoto = result.secure_url;
    }

    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 400, "Invalid Student ID");
    const before = await User.findById(req.params.id).select("studentId batch studentName").lean();
    if (!before) return renderError(req, res, 404, "Student not found");
    const updated = await User.findByIdAndUpdate(req.params.id, updateData, { new: true });
    // Fees, marks and attendance follow the student when the name, ID or batch changes.
    await require("../../utils/studentRecords").migrateStudentRecords(before, updated);
    await logAudit(req, {
      action: "UPDATE",
      entityType: "User",
      entityId: req.params.id,
      details: `Updated student profile: ${studentName}`,
      academicYear: req.viewingYear
    });
    res.redirect(`/teacher/view_profile/${req.params.id}`);
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error updating profile");
  }
};

exports.processBulkStudentStatus = async (req, res) => {
  try {
    const mongoose = require("mongoose");
    const ids = [...new Set([].concat(req.body.ids || []).map(String))].filter(id => mongoose.Types.ObjectId.isValid(id));
    const isActive = req.body.isActive;
    if (typeof isActive !== "boolean") return res.status(400).json({ success: false, message: "Choose Activate or Deactivate." });
    if (!ids.length) return res.status(400).json({ success: false, message: "No students selected." });
    if (ids.length > 500) return res.status(400).json({ success: false, message: "Select at most 500 students at a time." });

    const allowed = (req.viewingBatches || []).map(String);
    const students = await User.find({ _id: { $in: ids }, batch: { $in: allowed } }).select("_id studentName isActive").lean();
    if (!students.length) return res.status(404).json({ success: false, message: "No matching students found." });

    const changing = students.filter(st => (st.isActive !== false) !== isActive);
    if (changing.length) {
      await User.updateMany({ _id: { $in: changing.map(st => st._id) } }, { $set: { isActive } });
    }
    await logAudit(req, {
      action: "UPDATE",
      entityType: "User",
      details: `Bulk ${isActive ? "activated" : "deactivated"} ${changing.length} student(s): ${changing.slice(0, 10).map(st => st.studentName).join(", ")}${changing.length > 10 ? "..." : ""}`,
      academicYear: req.viewingYear || "All"
    });
    res.json({ success: true, changed: changing.length, unchanged: students.length - changing.length });
  } catch (err) {
    console.error("Bulk student status error:", err);
    res.status(500).json({ success: false, message: "Failed to update students." });
  }
};

exports.toggleActiveStatus = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Student not found");
    const student = await User.findById(req.params.id);
    if (!student) return res.status(404).json({ success: false, message: "Student not found" });
    
    student.isActive = !student.isActive;
    await student.save();
    
    await logAudit(req, {
      action: "UPDATE",
      entityType: "User",
      entityId: student._id,
      details: `Toggled active status for ${student.studentName} to ${student.isActive ? 'Active' : 'Inactive'}`,
      academicYear: req.viewingYear || "All"
    });
    
    res.json({ success: true, isActive: student.isActive });
  } catch (err) {
    console.error("Error toggling status:", err);
    res.status(500).json({ success: false, message: "Error toggling status" });
  }
};

exports.renderViewProfile = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return renderError(req, res, 404, "Student not found");
    }

    const student = await User.findById(req.params.id).populate('batch').lean();
    if (!student) return renderError(req, res, 404, "Student not found");

    const studentId = student.studentId;
    const batchFilter = (req.viewingBatches && req.viewingBatches.length > 0) 
      ? { $in: req.viewingBatches } 
      : (student.batch ? student.batch._id : { $exists: true });

    const recentFees = await Fee.find({ studentId: studentId, status: "Paid", batch: batchFilter })
      .populate('batch')
      .sort({ datePaid: -1 })
      .lean();

    let recentScores = await Score.find({ studentId: studentId, batch: batchFilter })
      .populate('testId')
      .lean();

    recentScores.sort((a, b) => {
      const dateA = a.testId && a.testId.testDate ? new Date(a.testId.testDate) : new Date(a.createdAt);
      const dateB = b.testId && b.testId.testDate ? new Date(b.testId.testDate) : new Date(b.createdAt);
      return dateB - dateA;
    });

    const allAttendanceRecords = await Attendance.find({
      "records.studentId": studentId,
      batch: batchFilter,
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

    const scoreLabels = recentScores.slice(0, 10).map((score) => score.testName).reverse();
    const scoreData = recentScores.slice(0, 10).map((score) => score.percentage).reverse();

    const allStudents = await User.find({ batch: { $in: req.viewingBatches }, isActive: { $ne: false } })
      .populate('batch')
      .sort({ points: -1 })
      .lean();

    let studentRank = "-";
    const rankIndex = allStudents.findIndex(s => s._id.toString() === student._id.toString());
    if (rankIndex !== -1) {
      studentRank = require("../../utils/rank").withRanks(allStudents)[rankIndex]; // equal points share a rank, as everywhere else
    }

    // Syllabus progress: chapter count comes from the teacher's own tracker for this
    // student's batch; completion status is this specific student's own revision record.
    let syllabusProgress = [];
    if (student.batch) {
      const [syllabusRecords, progressRecords] = await Promise.all([
        Syllabus.find({ batch: student.batch._id }).lean(),
        StudentSyllabusProgress.find({ userRef: student._id, batch: student.batch._id }).lean(),
      ]);
      const progressBySubject = {};
      progressRecords.forEach(p => { progressBySubject[p.subject] = p.chapterStatuses || {}; });

      syllabusProgress = syllabusRecords.map(record => {
        const totalChapters = record.totalChapters || 10;
        const statuses = progressBySubject[record.subject] || {};
        let completed = 0;
        for (let i = 1; i <= totalChapters; i++) {
          if (statuses[i.toString()] === "completed") completed++;
        }
        return { subject: record.subject, completed, total: totalChapters };
      });
      syllabusProgress.sort((a, b) => a.subject.localeCompare(b.subject));
    }

    const insight = student.batch ? await gatherInsight(student) : null;

    // Fees are admin/owner only: a plain teacher gets the rest of the profile, not the fee figures.
    const seesFees = ["admin", "owner"].includes(req.session && req.session.role);
    if (!seesFees) delete student.monthlyFee;
    res.render("teacher/view_profile", {
      insight,
      student,
      recentFees: seesFees ? recentFees : [],
      recentScores,
      attendancePercentage,
      presentDays,
      absentDays,
      totalDays,
      scoreLabels,
      scoreData,
      studentRank,
      syllabusProgress,
    });
  } catch (err) {
    console.error("Error loading student profile:", err);
    renderError(req, res, 500, "Error loading student profile");
  }
};

exports.renderBulkAddStudents = async (req, res) => {
  try {
    const activeBatches = await Batch.find({ academicYear: req.viewingYear }).lean();
    const studentsRaw = await User.find({ batch: { $in: activeBatches.map(b => b._id) } }).populate('batch').lean();

    activeBatches.sort(sortBatches);
    studentsRaw.sort(sortStudentsByBatchAndId);

    res.render("teacher/bulk_add_students", { students: studentsRaw, batches: activeBatches });
  } catch (err) {
    console.error("Bulk add students GET error:", err);
    renderError(req, res, 500, "Error loading bulk add page");
  }
};

exports.processBulkSaveStudents = async (req, res) => {
  try {
    const studentsData = req.body;
    if (!Array.isArray(studentsData) || studentsData.length === 0) {
      return res.status(400).json({ error: "Invalid or empty data provided." });
    }

    // Plain teachers may add new students, but must not change existing ones (password, fee, active, batch): that is
    // admin/owner only, as on the single-student edit page. For them every write below is insert-only.
    const canEdit = ["admin", "owner"].includes(req.session && req.session.role);
    const bulkOps = [];
    const opMeta = []; // aligned with bulkOps, used to backfill mid-year students after insert
    const errors = [];
    let processed = 0;

    // Only plain strings reach the queries below (an object such as {"$ne": null} would match any student), and IDs are
    // upper-case because login upper-cases what is typed.
    studentsData.forEach((r) => {
      if (!r || typeof r !== "object") return;
      for (const k of ["id", "studentId", "batchId", "studentName", "mobileNo"]) if (r[k] !== undefined && typeof r[k] !== "string" && typeof r[k] !== "number") r[k] = "";
      if (r.id !== undefined) r.id = String(r.id);
      if (r.id && !mongoose.Types.ObjectId.isValid(r.id)) r.id = "";
      if (r.studentId) r.studentId = String(r.studentId).trim().toUpperCase();
      if (r.batchId) r.batchId = String(r.batchId);
    });
    const allStudentIds = studentsData.map(r => r.studentId).filter(Boolean);
    // Look in the batches the rows name (not only this year's), or an existing past-year student would look new and get their password reset.
    const namedBatches = [...new Set(studentsData.map(r => r && r.batchId).filter(b => b && mongoose.Types.ObjectId.isValid(String(b))))];
    const existingStudents = await User.find({ studentId: { $in: allStudentIds }, batch: { $in: namedBatches } }).lean();
    // studentId alone is ambiguous across batches — key by (studentId, batch) so a
    // brand-new student in one batch isn't mistaken for an existing one just because
    // their ID string was reused by someone else in a different batch, which would
    // otherwise silently skip generating them a password.
    const existingMap = new Set(existingStudents.map(s => `${s.studentId}|${s.batch}`));

    await Promise.all(studentsData.map(async (row, i) => {
      if (!row.studentName || !row.studentId || !row.batchId || !row.mobileNo) {
        errors.push(`Row ${i + 1}: Missing required fields (Name, ID, Batch, or Mobile).`);
        return;
      }
      if (!canEdit && row.id) {
        errors.push(`Row ${i + 1}: Only an admin or the owner can change an existing student. Nothing was changed.`);
        return;
      }

      const updateDoc = {
        studentName: row.studentName,
        studentId: row.studentId,
        batch: row.batchId,
        mobileNo: row.mobileNo,
        monthlyFee: row.monthlyFee || 0,
        email: row.email || "",
      };

      if (["Morning", "Evening", "NA"].includes(row.session)) {
        updateDoc.session = row.session;
      }

      if (row.isActive !== undefined && row.isActive !== "") {
        updateDoc.isActive = row.isActive === true || row.isActive === "true";
      }

      let parsedAdmissionDate = null;
      if (row.admissionDate) {
        const d = new Date(row.admissionDate);
        if (!isNaN(d.getTime())) {
          parsedAdmissionDate = d;
          updateDoc.admissionDate = d;
        }
      }

      if (row.password && String(row.password).trim() !== "") {
        // Cost 10 (not 12) here: hashing hundreds of rows at 12 would outlast a serverless timeout.
        const given = String(row.password).trim();
        const { cleanMobile } = require("../../utils/inputClean");
        updateDoc.password = await bcrypt.hash(given === String(row.mobileNo).trim() ? cleanMobile(given) : given, 10);
      } else if (!canEdit) {
        updateDoc.password = await bcrypt.hash(require("../../utils/inputClean").cleanMobile(String(row.mobileNo).trim()), 10);
      } else {
        if (!row.id && !existingMap.has(`${row.studentId}|${row.batchId}`)) {
          updateDoc.password = await bcrypt.hash(require("../../utils/inputClean").cleanMobile(String(row.mobileNo).trim()), 10);
        }
      }

      const filter = row.id ? { _id: row.id } : { studentId: row.studentId, batch: row.batchId };

      bulkOps.push({
        updateOne: {
          filter,
          // Insert-only for plain teachers: a student who already exists is left exactly as it is.
          update: canEdit ? { $set: updateDoc } : { $setOnInsert: updateDoc },
          upsert: true
        }
      });
      opMeta.push(parsedAdmissionDate ? {
        studentId: row.studentId,
        studentName: row.studentName,
        batchId: row.batchId,
        admissionDate: parsedAdmissionDate,
      } : null);
      processed++;
    }));

    // Rows that edit an existing student by id may rename them or move them to another batch.
    // Remember how they were, so their fees, marks and attendance can follow them afterwards.
    const editedRows = !canEdit ? [] : studentsData.filter(r => r && r.id && mongoose.Types.ObjectId.isValid(r.id) && r.studentId && r.batchId);
    const beforeById = new Map((await User.find({ _id: { $in: editedRows.map(r => r.id) } })
      .select("studentId batch studentName").lean()).map(u => [String(u._id), u]));

    if (bulkOps.length > 0) {
      const bulkResult = await User.bulkWrite(bulkOps);
      for (const row of editedRows) {
        const before = beforeById.get(String(row.id));
        if (before) {
          await require("../../utils/studentRecords").migrateStudentRecords(before, {
            studentId: row.studentId, batch: row.batchId, studentName: row.studentName,
          });
        }
      }
      await logAudit(req, {
        action: "BULK_UPDATE",
        entityType: "User",
        details: `Bulk saved ${processed} student records.`,
        academicYear: req.viewingYear
      });

      // Only newly-created (upserted) rows get the mid-year backfill — editing an
      // existing student's admission date shouldn't re-run the backfill and create
      // duplicate NA fee / absent score records for them.
      const upsertedIds = bulkResult.upsertedIds || {};
      const backfillIndices = Object.keys(upsertedIds).filter(idx => opMeta[idx]);
      if (backfillIndices.length > 0) {
        const batchIds = [...new Set(backfillIndices.map(idx => opMeta[idx].batchId))];
        const batches = await Batch.find({ _id: { $in: batchIds } }).lean();
        const batchMap = new Map(batches.map(b => [b._id.toString(), b]));

        await Promise.all(backfillIndices.map(idx => {
          const meta = opMeta[idx];
          const batch = batchMap.get(String(meta.batchId));
          if (!batch) return null;
          return backfillMidYearStudent({
            studentId: meta.studentId,
            studentName: meta.studentName,
            userRef: upsertedIds[idx],
            batch,
            admissionDate: meta.admissionDate,
          });
        }));
      }
    }

    res.json({
      success: true,
      inserted: processed,
      errors: errors,
    });
  } catch (err) {
    console.error("Bulk Add Students Error:", err);
    res.status(500).json({ error: "Server error during bulk save." });
  }
};

exports.generateBulkStudentReports = async (req, res) => {
  try {
    const allStudentsData = await User.find({ batch: { $in: req.viewingBatches }, role: { $ne: "teacher" } })
      .populate('batch')
      .sort({ points: -1 })
      .lean();

    if (allStudentsData.length === 0) {
      return renderError(req, res, 404, "No students found in the selected batches.");
    }

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=all-student-reports.zip");

    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.pipe(res);

    const studentIds = allStudentsData.map(s => s.studentId);

    // Fetch all related data upfront to avoid N+1 queries
    const allFees = await Fee.find({ studentId: { $in: studentIds }, status: { $in: ["Paid", NA_STATUS] }, batch: { $in: req.viewingBatches } })
      .populate('batch')
      .sort({ datePaid: 1 })
      .lean();

    const allScores = await Score.find({ studentId: { $in: studentIds }, batch: { $in: req.viewingBatches } })
      .populate("testId", "subject")
      .sort({ createdAt: 1 })
      .lean();

    const allAttendanceRecords = await Attendance.find({
      "records.studentId": { $in: studentIds },
      batch: { $in: req.viewingBatches },
    }).lean();

    // studentId alone is ambiguous across batches — key every grouping and lookup
    // by (studentId, batch) so two students sharing a studentId string in different
    // batches never end up with each other's fees/scores/attendance in their PDF.
    const feesMap = {};
    allFees.forEach(fee => {
      const key = `${fee.studentId}|${fee.batch ? fee.batch._id.toString() : ""}`;
      if (!feesMap[key]) feesMap[key] = [];
      feesMap[key].push(fee);
    });

    const scoresMap = {};
    allScores.forEach(score => {
      const key = `${score.studentId}|${score.batch}`;
      if (!scoresMap[key]) scoresMap[key] = [];
      scoresMap[key].push(score);
    });

    const reportRanks = require("../../utils/rank").withRanks(allStudentsData);
    for (let i = 0; i < allStudentsData.length; i++) {
      const student = allStudentsData[i];
      const studentId = student.studentId;
      const studentBatchId = student.batch ? student.batch._id.toString() : "";
      const key = `${studentId}|${studentBatchId}`;

      const recentFees = feesMap[key] || [];
      const recentScores = scoresMap[key] || [];

      let presentDays = 0;
      let absentDays = 0;
      let totalDays = 0;

      allAttendanceRecords.forEach((dayRecord) => {
        if (dayRecord.batch.toString() !== studentBatchId) return;
        const record = dayRecord.records.find((r) => r.studentId === studentId);
        if (record) {
          totalDays++;
          if (record.status === "P") presentDays++;
          if (record.status === "A") absentDays++;
        }
      });

      const attendancePercentage = (presentDays + absentDays) > 0 ? ((presentDays / (presentDays + absentDays)) * 100).toFixed(1) : 0;
      const studentRank = reportRanks[i]; // sorted by points; equal points share a rank

      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 40, left: 40, right: 40, bottom: 0 },
        bufferPages: true
      });

      const safeName = `${(student.batch ? student.batch.name : 'Unknown')}-${student.studentName}-${student.studentId}`.replace(/[^a-zA-Z0-9- ]/g, "").replace(/\s+/g, "-");

      archive.append(doc, { name: `${safeName}.pdf` });
      await drawStudentReport(doc, student, {
        recentFees,
        recentScores,
        attendancePercentage,
        presentDays,
        absentDays,
        totalDays,
        studentRank,
      });
      doc.end();
    }

    await archive.finalize();
  } catch (err) {
    console.error("Error generating bulk student reports:", err);
    if (!res.headersSent) {
      renderError(req, res, 500, "Error generating bulk report");
    }
  }
};

  exports.generatePublicStudentReport = async (req, res) => {
    try {
      const { id, signature } = req.params;

      // Verify signature
      const expectedSignature = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(id).digest('hex');
      if (signature !== expectedSignature) {
        return renderError(req, res, 403, "Invalid or expired report link");
      }

      const student = await User.findById(id).populate('batch').lean();
      if (!student) return renderError(req, res, 404, "Student not found");
      if (!student.batch) return renderError(req, res, 400, "This student has no batch assigned.");

      const studentId = student.studentId;

      const recentFees = await Fee.find({ studentId: studentId, status: { $in: ["Paid", NA_STATUS] }, batch: student.batch._id })
        .populate('batch')
        .sort({ datePaid: 1 })
        .lean();

      const recentScores = await Score.find({ studentId: studentId, batch: student.batch._id })
        .populate("testId", "subject topic testDate")
        .sort({ createdAt: 1 })
        .lean();

      const allAttendanceRecords = await Attendance.find({
        "records.studentId": studentId,
        batch: student.batch._id,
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

      const studentRank = await require("../../utils/rank").yearRank(student);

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
        "inline"
      );
    } catch (err) {
      console.error("Error generating public student report:", err);
      renderError(req, res, 500, "Error generating public student report");
    }
  };

  exports.generateStudentReport = async (req, res) => {
    try {
      if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return renderError(req, res, 404, "Student not found");
      const student = await User.findById(req.params.id).populate('batch').lean();
      if (!student) return renderError(req, res, 404, "Student not found");
      if (!student.batch) return renderError(req, res, 400, "This student has no batch assigned.");

      const studentId = student.studentId;

      const recentFees = await Fee.find({ studentId: studentId, status: { $in: ["Paid", NA_STATUS] }, batch: student.batch._id })
        .populate('batch')
        .sort({ datePaid: 1 })
        .lean();

      const recentScores = await Score.find({ studentId: studentId, batch: student.batch._id })
        .populate("testId", "subject topic testDate")
        .sort({ createdAt: 1 })
        .lean();

      const allAttendanceRecords = await Attendance.find({
        "records.studentId": studentId,
        batch: student.batch._id,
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

      const studentRank = await require("../../utils/rank").yearRank(student);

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
        "inline"
      );
    } catch (err) {
      console.error("Error generating student report:", err);
      if (!res.headersSent) {
        renderError(req, res, 500, "Error generating student report");
      }
    }
  };

  exports.printStudentDirectory = async (req, res) => {
    try {
      const students = await User.find({ batch: { $in: req.viewingBatches } })
        .populate('batch')
        .lean();

      students.sort(sortStudentsByBatchAndId);

      await generateStudentDirectoryPDF(students, req.viewingYear, res, "inline");
    } catch (err) {
      console.error("Error printing student directory:", err);
      if (!res.headersSent) {
        renderError(req, res, 500, "Error printing directory");
      }
    }
  };

// ---------- Report-card remark and "needs attention" ----------
const insights = require("../../utils/studentInsights");

// Marks and attendance trend for one student (the last 60 days of attendance, all their tests).
async function gatherInsight(student) {
  const batchId = student.batch._id || student.batch;
  const since = new Date(Date.now() - 62 * 24 * 60 * 60 * 1000);
  const [scores, sheets] = await Promise.all([
    Score.find({ studentId: student.studentId, batch: batchId }).select("score percentage createdAt").lean(),
    Attendance.find({ batch: batchId, date: { $gte: since }, "records.studentId": student.studentId }).select("date records").lean(),
  ]);
  const marks = insights.marksTrend(scores);
  const attendance = insights.attendanceTrend(sheets, student.studentId);
  return { marks, attendance, ...insights.assess(marks, attendance) };
}
exports.gatherInsight = gatherInsight;

async function ownStudent(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) { res.status(404).json({ success: false, message: "Student not found" }); return null; }
  const student = await User.findById(req.params.id).select("studentId batch studentName reportRemark").lean();
  if (!student || !(req.viewingBatches || []).map(String).includes(String(student.batch))) {
    res.status(404).json({ success: false, message: "Student not found" }); return null;
  }
  return student;
}

// Draft two lines for the report card. Nothing is saved: the teacher reads, edits, then saves.
exports.draftRemark = async (req, res) => {
  const student = await ownStudent(req, res);
  if (!student) return;
  const info = await gatherInsight(student);
  let remark = await insights.aiRemark(info.marks, info.attendance);
  const source = remark ? "ai" : "rules";
  if (!remark) remark = insights.ruleRemark(info.marks, info.attendance);
  res.json({ success: true, remark, source });
};

exports.saveRemark = async (req, res) => {
  const student = await ownStudent(req, res);
  if (!student) return;
  const { cleanMultiline } = require("../../utils/inputClean");
  const remark = cleanMultiline(320)(String(req.body.remark || ""));
  await User.updateOne({ _id: student._id }, { $set: { reportRemark: remark } });
  await logAudit(req, {
    action: "UPDATE", entityType: "User", entityId: student._id,
    details: remark ? `Saved report-card remark for ${student.studentName}` : `Cleared report-card remark for ${student.studentName}`,
    academicYear: req.viewingYear,
  });
  res.json({ success: true, remark });
};
