const mongoose = require("mongoose");
const User = require("../../models/User");
const Batch = require("../../models/Batch");
const Attendance = require("../../models/Attendance");
const { sortStudentsByBatchAndId } = require("../../utils/sortHelpers");
const { logAudit } = require("../../utils/auditService");
const { renderError } = require("../../utils/renderError");

const MONTH_NAME_TO_NUMBER = {
  January: 1, February: 2, March: 3, April: 4, May: 5, June: 6,
  July: 7, August: 8, September: 9, October: 10, November: 11, December: 12,
};

exports.renderManageAttendance = async (req, res) => {
  try {
    const students = await User.find({ batch: { $in: req.viewingBatches } })
      .populate('batch')
      .lean();
    students.sort(sortStudentsByBatchAndId);
    const attendanceRecords = await Attendance.find({ batch: { $in: req.viewingBatches } }).lean();

    // studentId alone is ambiguous — it's only unique per (studentId, batch), so every
    // map key here pairs it with the Attendance document's own batch (record.batch),
    // matching the client-side attendanceKey() helper in manage_attendance.ejs.
    const attendanceMap = {};
    attendanceRecords.forEach((record) => {
      const dateString = record.date.toISOString().split('T')[0];
      const batchId = record.batch.toString();
      // Merge — a date has one document per batch, so resetting here would
      // keep only whichever batch's document happened to come last.
      if (!attendanceMap[dateString]) attendanceMap[dateString] = {};
      (record.records || []).forEach(
        (r) => (attendanceMap[dateString][`${r.studentId}|${batchId}`] = r.status)
      );
    });

    res.render("teacher/manage_attendance", {
      students,
      attendance: attendanceMap,
    });
  } catch (err) {
    console.error("Manage attendance GET error:", err);
    renderError(req, res, 500, "Error loading attendance");
  }
};

exports.processManageAttendance = async (req, res) => {
  try {
    const { date, records, batchId } = req.body;
    // A day that is not in the academic year of the batch would file the marks under the wrong year.
    {
      const { dateInAcademicYear } = require("../../utils/academicYear");
      const ids = batchId ? [String(batchId)] : [...new Set((records || []).map((r) => r && r.batch && String(r.batch)).filter(Boolean))];
      const batches = ids.length ? await require("../../models/Batch").find({ _id: { $in: ids } }).select("academicYear").lean() : [];
      if (batches.some((b) => !dateInAcademicYear(String(date).slice(0, 10), b.academicYear))) {
        return res.status(400).json({ success: false, message: "That day is outside this batch's academic year (May to April)." });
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
      // Each record already carries its own student's batch (manage_attendance.ejs
      // sends it directly from the already-batch-scoped row data) — grouping by that
      // instead of re-resolving via a bare studentId lookup avoids misfiling a
      // student's attendance under a different student's batch when the same
      // studentId string is reused across batches/academic years.
      const batchGroups = {};
      records.forEach(record => {
        if (record.batch) {
          const bId = record.batch.toString();
          if (!batchGroups[bId]) batchGroups[bId] = [];
          batchGroups[bId].push({ studentId: record.studentId, status: record.status });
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

    await logAudit(req, {
      action: "UPDATE",
      entityType: "Attendance",
      details: `Saved attendance for ${date}`,
      academicYear: req.viewingYear
    });

    res.json({ success: true, message: "Attendance saved successfully!" });
  } catch (err) {
    console.error("Error saving attendance:", err);
    res.status(500).json({ success: false, message: "Failed to save attendance." });
  }
};

exports.renderDetailedAttendance = async (req, res) => {
  try {
    const students = await User.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const attendanceRecords = await Attendance.find({ batch: { $in: req.viewingBatches } }).lean();

    // studentId alone is ambiguous across batches — key every student and every
    // incoming attendance record by (studentId, batch) so two students sharing a
    // studentId string in different batches never merge into one report row.
    const detailedReport = {};
    const allAttendanceDates = new Set();

    students.forEach(student => {
      const key = `${student.studentId}|${student.batch ? student.batch._id.toString() : ""}`;
      detailedReport[key] = {
        studentId: student.studentId,
        studentName: student.studentName,
        records: {},
        presentCount: 0,
        totalRecordedDays: 0,
      };
    });

    attendanceRecords.forEach(record => {
      const dateKey = record.date.toISOString().split('T')[0];
      const batchId = record.batch.toString();
      allAttendanceDates.add(dateKey);

      (record.records || []).forEach(r => {
        const key = `${r.studentId}|${batchId}`;
        if (detailedReport[key]) {
          const studentData = detailedReport[key];
          studentData.records[dateKey] = r.status;

          if (r.status === 'P') {
            studentData.presentCount++;
            studentData.totalRecordedDays++;
          } else if (r.status === 'A') {
            studentData.totalRecordedDays++;
          }
        }
      });
    });

    // One month of the academic year at a time (every day of it), with ‹ › to step; the OVERALL column still covers the whole year.
    const { resolveAcademicMonth } = require("../../utils/academicYear");
    const cur = resolveAcademicMonth(req.viewingYear, req.query.month);
    const numDays = new Date(Date.UTC(cur.year, cur.month, 0)).getUTCDate();
    const sortedDates = Array.from({ length: numDays }, (_, i) => `${cur.year}-${String(cur.month).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`);
    const reportArray = Object.values(detailedReport);

    res.render("teacher/detailed_attendance", {
      report: reportArray,
      allDates: sortedDates,
      monthNav: { label: `${cur.name} ${cur.year}`, prev: cur.prev && cur.prev.month, next: cur.next && cur.next.month },
    });
  } catch (err) {
    console.error("Error generating detailed attendance report:", err);
    renderError(req, res, 500, "Failed to generate detailed attendance report.");
  }
};

exports.renderDefaulters = async (req, res) => {
  try {
    const { year, month } = req.params;

    if (!/^\d{4}$/.test(year) || !/^(0?[1-9]|1[0-2])$/.test(month)) {
      return renderError(req, res, 400, "Invalid year or month format");
    }

    const startDate = new Date(`${year}-${month}-01`);
    const endDate = new Date(Date.UTC(Number(year), parseInt(month), 0));

    const students = await User.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();

    const attendanceDocs = await Attendance.find({
      date: {
        $gte: startDate.toISOString().split("T")[0],
        $lte: endDate.toISOString().split("T")[0],
      },
      batch: { $in: req.viewingBatches },
    }).lean();

    // studentId alone is ambiguous across batches — key every student and every
    // attendance record by (studentId, batch) so two students sharing a studentId
    // string in different batches never merge into one defaulter row.
    const stats = {};
    students.forEach((s) => {
      const key = `${s.studentId}|${s.batch ? s.batch._id.toString() : ""}`;
      stats[key] = {
        studentId: s.studentId,
        studentName: s.studentName,
        standard: (s.batch ? s.batch.name : 'Unknown'),
        mobileNo: s.mobileNo,
        present: 0,
        absent: 0,
        total: 0,
        percentage: 0,
      };
    });

    attendanceDocs.forEach((doc) => {
      const batchId = doc.batch.toString();
      doc.records.forEach((r) => {
        const key = `${r.studentId}|${batchId}`;
        if (stats[key]) {
          if (r.status === "P") stats[key].present++;
          if (r.status === "A") stats[key].absent++;
          stats[key].total++;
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

    const headerUrl = process.env.CLOUDINARY_HEADER_URL || "";

    res.render("teacher/defaulters", { year, month, defaulters, headerUrl });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error generating defaulter list");
  }
};

exports.downloadDefaulters = async (req, res) => {
  try {
    const { year, month } = req.params;

    if (!/^\d{4}$/.test(year) || !/^(0?[1-9]|1[0-2])$/.test(month)) {
      return renderError(req, res, 400, "Invalid year or month format");
    }

    const startDate = new Date(`${year}-${month}-01`);
    const endDate = new Date(Date.UTC(Number(year), parseInt(month), 0));

    const students = await User.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();

    const attendanceDocs = await Attendance.find({
      date: {
        $gte: startDate.toISOString().split("T")[0],
        $lte: endDate.toISOString().split("T")[0],
      },
      batch: { $in: req.viewingBatches },
    }).lean();

    const stats = {};
    students.forEach((s) => {
      const key = `${s.studentId}|${s.batch ? s.batch._id.toString() : ""}`;
      stats[key] = {
        studentId: s.studentId,
        studentName: s.studentName,
        standard: (s.batch ? s.batch.name : 'Unknown'),
        mobileNo: s.mobileNo,
        present: 0,
        absent: 0,
        total: 0,
        percentage: 0,
      };
    });

    attendanceDocs.forEach((doc) => {
      const batchId = doc.batch.toString();
      doc.records.forEach((r) => {
        const key = `${r.studentId}|${batchId}`;
        if (stats[key]) {
          if (r.status === "P") stats[key].present++;
          if (r.status === "A") stats[key].absent++;
          stats[key].total++;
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

    const { generateAttendanceDefaultersPDF } = require("../../utils/pdfUtils");
    await generateAttendanceDefaultersPDF({ defaulters, month, year }, res, "inline");
  } catch (err) {
    console.error("Attendance defaulters download error:", err);
    renderError(req, res, 500, "Error generating PDF");
  }
};


exports.downloadAttendanceLedger = async (req, res) => {
  try {
    const { mode, month, year, start, end, studentId, batch } = req.query;
    let startDate, endDate, rangeLabel;

    if (mode === "range") {
      if (!start || !end) return renderError(req, res, 400, "Start and end dates are required.");
      startDate = new Date(`${start}T00:00:00.000Z`);
      endDate = new Date(`${end}T23:59:59.999Z`);
      if (isNaN(startDate) || isNaN(endDate) || startDate > endDate) {
        return renderError(req, res, 400, "Invalid date range.");
      }
      const fmt = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
      rangeLabel = `${fmt(startDate)} - ${fmt(endDate)}`;
    } else {
      const monthNum = parseInt(month, 10);
      const yearNum = parseInt(year, 10);
      if (!monthNum || monthNum < 1 || monthNum > 12 || !yearNum) {
        return renderError(req, res, 400, "A valid month and year are required.");
      }
      startDate = new Date(Date.UTC(yearNum, monthNum - 1, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(yearNum, monthNum, 0, 23, 59, 59, 999));
      const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      rangeLabel = `${monthNames[monthNum - 1]} ${yearNum}`;
    }

    // studentId alone is ambiguous — the same human-readable ID can be reused across
    // different batches/academic years. Pairing it with batch pins down the exact
    // student regardless of which academic year the teacher's session is currently
    // viewing (a mismatch there previously caused false "Student not found" errors).
    let studentFilter;
    if (studentId && batch && mongoose.Types.ObjectId.isValid(batch)) {
      studentFilter = { studentId, batch };
    } else {
      studentFilter = { batch: { $in: req.viewingBatches } };
      if (studentId) studentFilter.studentId = studentId;
    }

    const students = await User.find(studentFilter).populate("batch").lean();
    students.sort(sortStudentsByBatchAndId);

    if (studentId && students.length === 0) {
      return renderError(req, res, 404, "Student not found.");
    }
    if (studentId) {
      rangeLabel = `${students[0].studentName} - ${rangeLabel}`;
    }

    const relevantBatchIds = studentId
      ? students.map((s) => s.batch && s.batch._id).filter(Boolean)
      : req.viewingBatches;

    const attendanceRecords = await Attendance.find({
      batch: { $in: relevantBatchIds },
      date: { $gte: startDate, $lte: endDate },
    }).lean();

    const reportByStudentId = {};
    students.forEach((student) => {
      const key = `${student.studentId}|${student.batch ? student.batch._id.toString() : ""}`;
      reportByStudentId[key] = {
        studentId: student.studentId,
        studentName: student.studentName,
        batch: student.batch,
        records: {},
        presentCount: 0,
        totalRecordedDays: 0,
      };
    });

    const dateKeySet = new Set();
    attendanceRecords.forEach((record) => {
      const dateKey = record.date.toISOString().split("T")[0];
      const batchId = record.batch.toString();
      dateKeySet.add(dateKey);
      (record.records || []).forEach((r) => {
        const studentData = reportByStudentId[`${r.studentId}|${batchId}`];
        if (!studentData) return;
        studentData.records[dateKey] = r.status;
        if (r.status === "P") {
          studentData.presentCount++;
          studentData.totalRecordedDays++;
        } else if (r.status === "A") {
          studentData.totalRecordedDays++;
        }
      });
    });

    const dateKeys = Array.from(dateKeySet).sort();
    const reportArray = Object.values(reportByStudentId);

    const { generateAttendanceLedgerPDF } = require("../../utils/pdf/attendanceLedgerGenerator");
    await generateAttendanceLedgerPDF({ students: reportArray, dateKeys, rangeLabel }, res, "inline");
  } catch (err) {
    console.error("Error generating attendance ledger PDF:", err);
    renderError(req, res, 500, "Failed to generate attendance ledger PDF.");
  }
};

exports.renderBulkAttendance = async (req, res) => {
  try {
    // Only the months of the academic year being viewed (May to April). The calendar year comes from the academic year,
    // so a month is all the page needs to be told.
    const { resolveAcademicMonth } = require("../../utils/academicYear");
    const cur = resolveAcademicMonth(req.viewingYear, req.query.month);
    const selectedMonth = cur.month;
    const selectedYear = cur.year;
    const monthNav = { label: `${cur.name} ${cur.year}`, prev: cur.prev && cur.prev.month, next: cur.next && cur.next.month };

    const students = await User.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);

    const numDays = new Date(selectedYear, selectedMonth, 0).getDate();
    const daysArray = [];
    for (let d = 1; d <= numDays; d++) {
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      daysArray.push(dateStr);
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
    daysArray.forEach(date => {
      attendanceMap[date] = {};
    });

    // studentId alone is ambiguous across batches — key by (studentId, batch), matching
    // the data-batch attribute bulk_attendance.ejs already carries on each cell.
    attendanceRecords.forEach(record => {
      const dateStr = record.date.toISOString().split('T')[0];
      const batchId = record.batch.toString();
      if (attendanceMap[dateStr]) {
        (record.records || []).forEach(r => {
          attendanceMap[dateStr][`${r.studentId}|${batchId}`] = r.status;
        });
      }
    });

    res.render("teacher/bulk_attendance", {
      students,
      daysArray,
      attendanceMap,
      selectedMonth,
      selectedYear,
      monthNav
    });
  } catch (err) {
    console.error("Error rendering bulk attendance:", err);
    renderError(req, res, 500, "Error rendering bulk attendance");
  }
};

exports.processBulkSaveAttendance = async (req, res) => {
  try {
    const { attendanceData } = req.body;
    if (!attendanceData) {
      return res.status(400).json({ success: false, message: "Missing attendance data" });
    }

    const { dateInAcademicYear } = require("../../utils/academicYear");
    const Batch = require("../../models/Batch");
    const batchYear = {};
    const yearOfBatch = async (id) => { const k = String(id); if (!(k in batchYear)) { const b = /^[a-f\d]{24}$/i.test(k) ? await Batch.findById(k).select("academicYear").lean() : null; batchYear[k] = b ? b.academicYear : null; } return batchYear[k]; };

    // Check every day first, so a bad one saves nothing at all.
    for (const [dateStr, records] of Object.entries(attendanceData)) {
      for (const r of records) {
        const ay = r && r.batch ? await yearOfBatch(r.batch) : null;
        if (ay && !dateInAcademicYear(dateStr, ay)) {
          return res.status(400).json({ success: false, message: `${dateStr} is outside this batch's academic year (May to April). Nothing was saved for it.` });
        }
      }
    }

    for (const [dateStr, records] of Object.entries(attendanceData)) {
      const recordsByBatch = {};

      for (const r of records) {
        // "" means the mark was cleared (P, A and H are the only real marks).
        if (!r || !["P", "A", "H", ""].includes(r.status)) continue;
        const student = await User.findOne({ studentId: r.studentId, batch: r.batch });
        if (student && student.batch) {
          const batchId = student.batch.toString();
          if (!recordsByBatch[batchId]) {
            recordsByBatch[batchId] = [];
          }
          recordsByBatch[batchId].push({
            studentId: r.studentId,
            userRef: student._id,
            status: r.status
          });
        }
      }

      for (const [batchId, batchRecords] of Object.entries(recordsByBatch)) {
        let attendance = await Attendance.findOne({
          date: new Date(dateStr),
          batch: batchId
        });

        if (attendance) {
          batchRecords.forEach(newRecord => {
            const existingIndex = attendance.records.findIndex(r => r.studentId === newRecord.studentId);
            if (newRecord.status === "") {
              if (existingIndex !== -1) attendance.records.splice(existingIndex, 1); // cleared: the saved mark is removed
            } else if (existingIndex !== -1) {
              attendance.records[existingIndex].status = newRecord.status;
            } else {
              attendance.records.push(newRecord);
            }
          });
        } else {
          const toAdd = batchRecords.filter(r => r.status !== "");
          if (!toAdd.length) continue;
          attendance = new Attendance({
            batch: batchId,
            date: new Date(dateStr),
            records: toAdd
          });
        }
        if (attendance.records.length === 0) await Attendance.deleteOne({ _id: attendance._id });
        else await attendance.save();
      }
    }

    await logAudit(req, {
      action: "BULK_UPDATE",
      entityType: "Attendance",
      details: `Bulk saved attendance records`,
      academicYear: req.viewingYear
    });

    res.json({ success: true, message: "Attendance saved successfully" });
  } catch (err) {
    console.error("Error saving bulk attendance:", err);
    res.status(500).json({ success: false, message: "Failed to save attendance" });
  }
};

// Body: { month: "August" (full month name, from the <select>'s option text), year: "2026" }
exports.sendMonthlyAttendanceEmails = async (req, res) => {
  try {
    const { month, year } = req.body;
    const monthNum = MONTH_NAME_TO_NUMBER[month];
    if (!monthNum || !/^\d{4}$/.test(String(year))) {
      return res.status(400).json({ success: false, message: "Invalid month or year." });
    }

    const startDate = new Date(`${year}-${String(monthNum).padStart(2, "0")}-01`);
    const endDate = new Date(Date.UTC(Number(year), monthNum, 0));

    const students = await User.find({ batch: { $in: req.viewingBatches } }).lean();

    const attendanceDocs = await Attendance.find({
      date: {
        $gte: startDate.toISOString().split("T")[0],
        $lte: endDate.toISOString().split("T")[0],
      },
      batch: { $in: req.viewingBatches },
    }).lean();

    const stats = {};
    students.forEach((s) => {
      const key = `${s.studentId}|${s.batch ? s.batch.toString() : ""}`;
      stats[key] = { present: 0, absent: 0, total: 0 };
    });

    attendanceDocs.forEach((doc) => {
      const batchId = doc.batch.toString();
      doc.records.forEach((r) => {
        const key = `${r.studentId}|${batchId}`;
        if (stats[key]) {
          if (r.status === "P") stats[key].present++;
          if (r.status === "A") stats[key].absent++;
          stats[key].total++;
        }
      });
    });

    const { sendMonthEndAttendance } = require("../../utils/emailService");

    // Everyone who should get an email, in a fixed order. A big class cannot be emailed inside one request, so the caller
    // sends `start` (how many of this list are already done) and keeps asking while the reply has a `next`.
    const eligible = students.filter((student) => {
      const s = stats[`${student.studentId}|${student.batch ? student.batch.toString() : ""}`];
      // Skip students with no attendance marked this month — nothing meaningful to report.
      return s && (s.present + s.absent) > 0 && student.email;
    });
    const start = Math.max(0, parseInt(req.body.start, 10) || 0);
    const startedAt = Date.now();
    const TIME_BUDGET_MS = 40 * 1000; // the server function is allowed 60 s; stop before it is cut off mid-send

    let sentCount = 0, i = start;
    for (; i < eligible.length; i++) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) break;
      const student = eligible[i];
      const s = stats[`${student.studentId}|${student.batch ? student.batch.toString() : ""}`];
      const percentage = ((s.present / (s.present + s.absent)) * 100).toFixed(1);
      await sendMonthEndAttendance(student.email, student.studentName, month, year, s.present, s.absent, percentage, {
        studentRef: student._id,
        academicYear: req.viewingYear,
      });
      await new Promise(r => setTimeout(r, 500));
      sentCount++;
    }
    const next = i < eligible.length ? i : null;

    if (start === 0 || next === null) {
      await logAudit(req, {
        action: "BULK_UPDATE",
        entityType: "User",
        details: `Emailed ${month} ${year} attendance report (${next === null ? "finished" : "started"}; ${eligible.length} student(s) with an email and attendance)`,
        academicYear: req.viewingYear,
      });
    }

    res.json({
      success: true,
      sent: sentCount,
      total: eligible.length,
      next,
      message: next === null
        ? `Attendance report sent to ${eligible.length} student(s).`
        : `Sending... ${i} of ${eligible.length} done.`,
    });
  } catch (err) {
    console.error("Error sending monthly attendance emails:", err);
    res.status(500).json({ success: false, message: "Failed to send attendance emails." });
  }
};
