const User = require("../../models/User");
const { istNow } = require("../../utils/istDate");
const Batch = require("../../models/Batch");
const Fee = require("../../models/Fee");
const { getAvailableAcademicYears, calculateCurrentAcademicYear } = require("../../utils/academicYear");
const { sortStudentsByBatchAndId } = require("../../utils/sortHelpers");
const { generateFeeDefaultersPDF } = require("../../utils/pdfUtils");
const { ACADEMIC_MONTHS } = require("../../utils/constants");
const { NA_STATUS, NA_REASONS, feeYearForMonth, naMonthSet, billableMonths } = require("../../utils/feeHelpers");
const { logAudit } = require("../../utils/auditService");
const { sendFeeReminder } = require("../../utils/emailService");
const { renderError } = require("../../utils/renderError");

// Academic months whose fee is due. The academic year starts in May and a month's fee is due
// on the 10th (the same rule the student pages use): on 9 June only May is due, on 10 June
// May and June are. (The old lookup table was off by one and, in May, returned all twelve months.)
const CALENDAR_TO_ACADEMIC_INDEX = { 4: 0, 5: 1, 6: 2, 7: 3, 8: 4, 9: 5, 10: 6, 11: 7, 0: 8, 1: 9, 2: 10, 3: 11 };
const FEE_DUE_DAY = 10;
function monthsBeforeCurrent(allMonths, today = istNow()) {
  const idx = CALENDAR_TO_ACADEMIC_INDEX[today.getMonth()];
  return allMonths.slice(0, today.getDate() >= FEE_DUE_DAY ? idx + 1 : idx);
}
exports.monthsBeforeCurrent = monthsBeforeCurrent;

// Months of a given academic year whose fee is already due: an earlier year is fully due, a later year not at all, the
// current year up to the 10th rule above. One definition, so "balance" is the same number on every screen.
function elapsedMonthsFor(yearStr, allMonths = ACADEMIC_MONTHS, today = istNow()) {
  return allMonths.slice(0, require("../../utils/feeHelpers").monthsElapsedFor(yearStr, today));
}
exports.elapsedMonthsFor = elapsedMonthsFor;
exports.renderRevenueReport = async (req, res) => {
  try {
    const months = ACADEMIC_MONTHS;

    const fees = await Fee.find({
      status: "Paid",
      batch: { $in: req.viewingBatches }
    }).populate('batch');

    const monthlyRevenue = {};
    const standardStats = {};
    const methodStats = { Cash: 0, UPI: 0, Razorpay: 0 };
    let totalRevenue = 0;

    months.forEach((month) => {
      monthlyRevenue[month] = 0;
    });

    fees.forEach((fee) => {
      if (monthlyRevenue[fee.month] !== undefined) {
        monthlyRevenue[fee.month] += fee.amount;
      }

      const batchName = fee.batch ? fee.batch.name : 'Unknown';
      if (!standardStats[batchName]) {
        standardStats[batchName] = { total: 0, count: 0 };
      }
      standardStats[batchName].total += fee.amount;
      standardStats[batchName].count++;

      if (methodStats[fee.method] !== undefined) {
        methodStats[fee.method]++;
      }

      totalRevenue += fee.amount;
    });

    const paymentCount = fees.length;
    const averageRevenue = paymentCount > 0 ? (totalRevenue / paymentCount).toFixed(2) : 0;

    const recentPayments = await Fee.find({ status: "Paid", batch: { $in: req.viewingBatches } })
      .populate('batch')
      .sort({ datePaid: -1 })
      .limit(10);

    const years = getAvailableAcademicYears();

    res.render("teacher/revenue_report", {
      months,
      monthlyRevenue,
      totalRevenue,
      averageRevenue,
      paymentCount,
      standardStats,
      methodStats,
      recentPayments,
      years,
      selectedYear: req.viewingYear,
    });
  } catch (err) {
    console.error("Error generating revenue report:", err);
    renderError(req, res, 500, "Error generating revenue report");
  }
};

exports.renderManageFees = async (req, res) => {
  try {
    const batches = await Batch.find({ academicYear: req.viewingYear }).lean();
    const getBatchOrderValue = (name) => {
      if (!name) return 999;
      const lowerName = name.toLowerCase();
      if (lowerName.includes("pre") || lowerName.includes("kg")) return 0;
      const match = lowerName.match(/^(\d+)/);
      if (match) return parseInt(match[1]);
      return 100;
    };
    batches.sort((a, b) => getBatchOrderValue(a.name) - getBatchOrderValue(b.name));

    const students = await User.find(
      { batch: { $in: req.viewingBatches } },
      "studentId studentName batch monthlyFee isActive mobileNo"
    )
      .populate("batch")
      .lean();
    students.sort(sortStudentsByBatchAndId);
    
    const allFees = await Fee.find({ batch: { $in: req.viewingBatches } }).populate('batch').lean();

    const months = ACADEMIC_MONTHS;

    const report = students.map((student) => {
      const batchId = student.batch ? String(student.batch._id) : null;
      const studentFees = allFees.filter(
        (f) => f.studentId === student.studentId && String(f.batch && f.batch._id) === batchId
      );

      let totalPaid = 0;
      const records = {};

      months.forEach((month) => {
        const feeRecord = studentFees.find((f) => f.month === month);

        if (feeRecord && feeRecord.status === NA_STATUS) {
          records[month] = { status: "NA", reason: feeRecord.naReason || "" };
        } else if (feeRecord) {
          records[month] = {
            status: "Paid",
            amount: feeRecord.amount,
            datePaid: new Date(feeRecord.datePaid),
            method: feeRecord.method,
            feeId: feeRecord._id
          };
          totalPaid += feeRecord.amount;
        } else {
          records[month] = { status: "Unpaid" };
        }
      });

      // Months marked N/A are not receivable, so they are left out of the total due.
      const naMonths = naMonthSet(studentFees);
      const monthlyFee = student.monthlyFee || 0;
      // Balance = fee for every month already due that has no payment yet (same rule as the defaulters list and the student's own screen).
      // yearTotal keeps the full-year figure for anyone who wants it.
      const dueMonths = billableMonths(elapsedMonthsFor(req.viewingYear, months), naMonths);
      const totalDue = monthlyFee * dueMonths.length;
      const balance = dueMonths.filter((m) => records[m].status !== "Paid").length * monthlyFee;
      const yearTotal = monthlyFee * billableMonths(months, naMonths).length;

      return {
        _id: student._id,
        studentName: student.studentName,
        studentId: student.studentId,
        mobileNo: student.mobileNo,
        isActive: student.isActive,
        standard: (student.batch ? student.batch.name : 'Unknown'),
        records: records,
        totalPaid: totalPaid,
        totalDue: totalDue,
        balance: balance,
        yearTotal,
      };
    });

    res.render("teacher/manage_fees", { report, months, students, batches, naReasons: NA_REASONS });
  } catch (err) {
    console.error("Error loading fees manager:", err);
    renderError(req, res, 500, "Error loading fees manager");
  }
};

exports.renderFeeDefaulters = async (req, res) => {
  try {
    const selectedYearStr = req.query.year || req.viewingYear;
    const years = getAvailableAcademicYears(5).map(y => parseInt(y.split("-")[0]));
    const selectedYear = parseInt(selectedYearStr.split("-")[0]);

    const batches = await Batch.find({ academicYear: selectedYearStr });
    const batchIds = batches.map(b => b._id);
    
    const students = (await User.find({ batch: { $in: batchIds } }).populate('batch').lean()).filter((s) => s.isActive !== false); // students who left are not chased for fees
    students.sort(sortStudentsByBatchAndId);
    const fees = await Fee.find({ batch: { $in: batchIds }, status: { $in: ['Paid', NA_STATUS] } }).lean();

    const allMonths = ACADEMIC_MONTHS;
    
    const today = istNow();
    let elapsedMonths = elapsedMonthsFor(selectedYearStr, allMonths, today);

    const defaulters = [];
    const monthData = {};
    allMonths.forEach(m => { monthData[m] = []; });

    students.forEach(student => {
      // Student IDs repeat across batches, so the batch has to match too.
      const studentBatchId = student.batch ? String(student.batch._id) : null;
      const studentFees = fees.filter(
        f => f.studentId === student.studentId && String(f.batch) === studentBatchId
      );
      // Both "Paid" and "NA" months are settled — an N/A month was never owed.
      const settledMonths = studentFees.map(f => f.month);
      const unpaidMonths = elapsedMonths.filter(m => !settledMonths.includes(m));

      if (unpaidMonths.length > 0) {
        const monthlyFee = student.monthlyFee || 0;
        const balance = unpaidMonths.length * monthlyFee;

        const defaulter = {
          id: student._id,
          studentId: student.studentId,
          studentName: student.studentName,
          email: student.email,
          mobileNo: student.mobileNo,
          standard: student.batch ? student.batch.name : 'Unknown',
          profilePhoto: student.profilePhoto,
          unpaidMonths,
          balance
        };
        defaulters.push(defaulter);

        unpaidMonths.forEach(m => {
          monthData[m].push({
            id: student._id,
            standard: student.batch ? student.batch.name : 'Unknown',
            studentId: student.studentId,
            studentName: student.studentName,
            email: student.email,
            mobileNo: student.mobileNo,
            balance: monthlyFee,
            profilePhoto: student.profilePhoto
          });
        });
      }
    });

    res.render("teacher/fee_defaulters", {
      defaulters,
      monthData,
      effectiveMonths: elapsedMonths,
      years,
      selectedYear,
      selectedYearStr,
      headerUrl: ""
    });
  } catch (err) {
    console.error("Fee defaulters error:", err);
    renderError(req, res, 500, "Server Error");
  }
};

exports.downloadFeeDefaulters = async (req, res) => {
  try {
    const selectedYearStr = req.query.year || req.viewingYear;
    const filterType = req.query.type; // 'batch', 'month', 'allBatches', 'allMonths'
    const filterValue = req.query.value;
    const reportTitle = req.query.title || "FEE DEFAULTERS REPORT";

    const batches = await Batch.find({ academicYear: selectedYearStr });
    const batchIds = batches.map(b => b._id);
    
    const students = (await User.find({ batch: { $in: batchIds } }).populate('batch').lean()).filter((s) => s.isActive !== false); // students who left are not chased for fees
    students.sort(sortStudentsByBatchAndId);
    const fees = await Fee.find({ batch: { $in: batchIds }, status: { $in: ['Paid', NA_STATUS] } }).lean();

    const allMonths = ACADEMIC_MONTHS;
    
    const today = istNow();
    let elapsedMonths = elapsedMonthsFor(selectedYearStr, allMonths, today);

    let defaulters = [];
    let monthData = {};
    allMonths.forEach(m => { monthData[m] = []; });

    students.forEach(student => {
      // Student IDs repeat across batches, so the batch has to match too.
      const studentBatchId = student.batch ? String(student.batch._id) : null;
      const studentFees = fees.filter(
        f => f.studentId === student.studentId && String(f.batch) === studentBatchId
      );
      // Both "Paid" and "NA" months are settled — an N/A month was never owed.
      const settledMonths = studentFees.map(f => f.month);
      const unpaidMonths = elapsedMonths.filter(m => !settledMonths.includes(m));

      if (unpaidMonths.length > 0) {
        const monthlyFee = student.monthlyFee || 0;
        const balance = unpaidMonths.length * monthlyFee;

        const defaulter = {
          studentId: student.studentId,
          studentName: student.studentName,
          mobileNo: student.mobileNo,
          standard: student.batch ? student.batch.name : 'Unknown',
          profilePhoto: student.profilePhoto,
          unpaidMonths,
          balance
        };
        defaulters.push(defaulter);

        unpaidMonths.forEach(m => {
          monthData[m].push({
            standard: student.batch ? student.batch.name : 'Unknown',
            studentId: student.studentId,
            studentName: student.studentName,
            profilePhoto: student.profilePhoto,
            balance: monthlyFee
          });
        });
      }
    });

    // Apply filtering based on requested PDF type
    if (filterType === 'batch') {
      defaulters = defaulters.filter(d => d.standard === filterValue);
      monthData = {};
      elapsedMonths = [];
    } else if (filterType === 'allBatches') {
      monthData = {};
      elapsedMonths = [];
    } else if (filterType === 'month') {
      defaulters = [];
      const tempMonthData = {};
      tempMonthData[filterValue] = monthData[filterValue] || [];
      monthData = tempMonthData;
      elapsedMonths = [filterValue];
    } else if (filterType === 'allMonths') {
      defaulters = [];
      // keep full monthData
    }

    await generateFeeDefaultersPDF({
      defaulters,
      monthData,
      effectiveMonths: elapsedMonths,
      selectedYearStr,
      reportTitle
    }, res, "inline");

  } catch (err) {
    console.error("Fee defaulters download error:", err);
    renderError(req, res, 500, "Error generating PDF");
  }
};
exports.processAddFees = async (req, res) => {
  try {
    const { studentId, standard, amount, month, method, datePaid } = req.body;
    const batchId = standard; 
    const ObjectIdOk = (v) => require('mongoose').Types.ObjectId.isValid(String(v || ''));
    if (!ObjectIdOk(studentId) || !ObjectIdOk(batchId)) return res.status(400).json({ success: false, message: "Choose a student and a batch." });
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) return res.status(400).json({ success: false, message: "Enter a valid fee amount." });
    const studentObj = await User.findById(studentId).populate('batch');
    
    if (!studentObj) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    // The year of the month comes from the batch's academic year (the student's own pages look fees up that way),
    // whatever the browser or phone sent.
    const batchDoc = await require("../../models/Batch").findById(batchId).select("academicYear").lean();
    const year = require("../../utils/feeHelpers").feeYearForMonth(month, batchDoc && batchDoc.academicYear);

    const existingFee = await Fee.findOne({ studentId: studentObj.studentId, month, year, batch: batchId });
    if (existingFee) {
      return res.status(400).json({ success: false, message: "Fee already exists for this month." });
    }
    
    const fee = new Fee({ 
      studentId: studentObj.studentId, 
      studentName: studentObj.studentName, 
      studentEmail: studentObj.email || "",
      userRef: studentObj._id,
      batch: batchId, 
      amount, 
      month, 
      year, 
      method, 
      datePaid, 
      status: "Paid" 
    });
    const savedFee = await fee.save();

    // Send email receipt
    if (studentObj.email && Number(amount) > 0) {
      const { sendFeeReceipt } = require("../../utils/emailService");
      sendFeeReceipt(studentObj.email, studentObj.studentName, month, year, amount, {
        fee: savedFee.toObject(),
        student: studentObj.toObject ? studentObj.toObject() : studentObj
      }).catch(err => console.error("Error sending fee receipt email:", err));
    }

    await logAudit(req, {
      action: "CREATE",
      entityType: "Fee",
      entityId: savedFee._id,
      details: `Collected fee for ${studentObj.studentName} (${month} ${year}): ₹${amount}`,
      academicYear: req.viewingYear
    });

    res.json({ success: true, message: "Fee added successfully" });
  } catch (err) {
    const known = require("../../utils/dbErrors").friendlyDbError(err, "fee entry");
    if (known) return res.status(known.status).json({ success: false, message: known.message });
    console.error(err);
    res.status(500).json({ success: false, message: "Error adding fee" });
  }
};

// Marks a single month "not applicable" for one student, or clears that mark.
// Used for students who join mid-year, so their earlier months stop counting as
// dues instead of being papered over with a ₹0 payment.
// Body: { studentId (User _id), month, action: "mark" | "unmark", reason }
exports.setMonthApplicability = async (req, res) => {
  try {
    const { studentId, month, action } = req.body;
    const reason = String(req.body.reason || "").trim().slice(0, 120);

    if (!ACADEMIC_MONTHS.includes(month)) {
      return res.status(400).json({ success: false, message: "Invalid month." });
    }
    if (action !== "mark" && action !== "unmark") {
      return res.status(400).json({ success: false, message: "Invalid action." });
    }
    if (action === "mark" && !reason) {
      return res.status(400).json({ success: false, message: "A reason is required to mark a month N/A." });
    }

    const student = await User.findById(studentId).populate("batch");
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }
    if (!student.batch) {
      return res.status(400).json({ success: false, message: "Student has no batch assigned." });
    }

    const batchId = student.batch._id;
    const existing = await Fee.findOne({ studentId: student.studentId, month, batch: batchId });

    if (existing && existing.status !== NA_STATUS) {
      return res.status(400).json({
        success: false,
        message: `${month} is already recorded as paid. Delete that payment before marking it N/A.`,
      });
    }

    if (action === "unmark") {
      if (!existing) {
        return res.json({ success: true, status: "Unpaid" });
      }
      await Fee.deleteOne({ _id: existing._id });
      await logAudit(req, {
        action: "DELETE",
        entityType: "Fee",
        entityId: existing._id,
        details: `Marked ${month} as payable again for ${student.studentName} (${student.studentId})`,
        academicYear: req.viewingYear,
      });
      return res.json({ success: true, status: "Unpaid" });
    }

    // Already N/A — just update the reason.
    if (existing) {
      if (existing.naReason !== reason) {
        existing.naReason = reason;
        await existing.save();
        await logAudit(req, {
          action: "UPDATE",
          entityType: "Fee",
          entityId: existing._id,
          details: `Updated N/A reason for ${student.studentName} (${student.studentId}) ${month}: ${reason}`,
          academicYear: req.viewingYear,
        });
      }
      return res.json({ success: true, status: NA_STATUS, reason });
    }

    const fee = new Fee({
      studentId: student.studentId,
      studentName: student.studentName,
      studentEmail: student.email || "",
      userRef: student._id,
      batch: batchId,
      month,
      year: feeYearForMonth(month, student.batch.academicYear),
      amount: 0,
      status: NA_STATUS,
      naReason: reason,
    });
    await fee.save();

    await logAudit(req, {
      action: "CREATE",
      entityType: "Fee",
      entityId: fee._id,
      details: `Marked ${month} as not applicable for ${student.studentName} (${student.studentId}): ${reason}`,
      academicYear: req.viewingYear,
    });

    res.json({ success: true, status: NA_STATUS, reason });
  } catch (err) {
    console.error("Error updating month applicability:", err);
    res.status(500).json({ success: false, message: "Error updating month." });
  }
};

exports.renderBulkFees = async (req, res) => {
  try {
    const selectedYearStr = req.query.year || req.viewingYear;
    const years = getAvailableAcademicYears(5).map(y => parseInt(y.split("-")[0]));
    const selectedYear = parseInt(selectedYearStr.split("-")[0]);

    const batches = await Batch.find({ academicYear: selectedYearStr });
    const batchIds = batches.map(b => b._id);
    
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);
    const fees = await Fee.find({ batch: { $in: batchIds }, status: { $in: ['Paid', NA_STATUS] } }).lean();

    const months = ACADEMIC_MONTHS;

    // Keyed by student + batch, because student IDs repeat across batches.
    const feeKey = (studentId, batchId) => `${studentId}|${batchId}`;
    const feeMap = {};
    students.forEach(student => {
      feeMap[feeKey(student.studentId, student.batch ? student.batch._id : "")] = {};
    });

    fees.forEach(fee => {
      const key = feeKey(fee.studentId, fee.batch);
      if (feeMap[key]) {
        feeMap[key][fee.month] = fee;
      }
    });

    const users = students.map(student => ({
      _id: student._id,
      studentId: student.studentId,
      studentName: student.studentName,
      monthlyFee: student.monthlyFee || 0,
      standard: student.batch ? student.batch._id : ''
    }));

    res.render("teacher/bulk_fees", {
      users,
      months,
      feeMap,
      years,
      selectedYear,
      naReasons: NA_REASONS
    });
  } catch (err) {
    console.error("Error rendering bulk fees:", err);
    renderError(req, res, 500, "Server Error");
  }
};

// ---- Bulk fee save (web grid and mobile app share this) ----
// Every row is validated and scoped to the batches the caller may manage BEFORE anything is
// written, so a bad row can never leave the grid half-saved, and request values can never
// reach a database filter as anything but plain strings/numbers.
const BULK_METHODS = ["Cash", "UPI", "Razorpay"];

function validateBulkFeeUpdates(updates, allowedBatchIds) {
  const allowed = new Set((allowedBatchIds || []).map(String));
  const errors = [];
  const clean = [];
  updates.forEach((u, idx) => {
    const row = idx + 1;
    if (!u || typeof u !== "object" || Array.isArray(u)) return errors.push(`Row ${row}: invalid`);
    const studentId = typeof u.studentId === "string" ? u.studentId.trim() : "";
    const standard = typeof u.standard === "string" ? u.standard : "";
    const month = typeof u.month === "string" ? u.month : "";
    const year = Number(u.year);
    if (!studentId || studentId.length > 40) return errors.push(`Row ${row}: bad student id`);
    if (!/^[a-f0-9]{24}$/i.test(standard)) return errors.push(`Row ${row}: bad batch`);
    if (!allowed.has(standard)) return errors.push(`Row ${row}: batch is outside the year you are viewing`);
    if (!ACADEMIC_MONTHS.includes(month)) return errors.push(`Row ${row}: bad month`);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return errors.push(`Row ${row}: bad year`);
    const item = { studentId, standard, month, year };
    if (u.deleteAction === true) {
      item.deleteAction = true;
    } else {
      const amount = Number(u.amount);
      const method = typeof u.method === "string" ? u.method : "";
      const datePaid = new Date(u.datePaid);
      if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) return errors.push(`Row ${row}: bad amount`);
      if (!BULK_METHODS.includes(method)) return errors.push(`Row ${row}: bad payment method`);
      if (isNaN(datePaid.getTime())) return errors.push(`Row ${row}: bad date`);
      Object.assign(item, { amount, method, datePaid });
    }
    clean.push(item);
  });
  return { errors, clean };
}

exports.applyBulkFeeUpdates = async function applyBulkFeeUpdates(updates, allowedBatchIds) {
  const { sendFeeReceipt } = require("../../utils/emailService");
  const { errors, clean } = validateBulkFeeUpdates(updates, allowedBatchIds);
  if (errors.length) return { ok: false, errors };

  const saved = [], deleted = [], skipped = [], unchanged = [];
  // The year of each month comes from the batch's academic year, whatever the screen sent.
  const batchYears = {};
  for (const bid of new Set(clean.map((u) => String(u.standard)))) {
    const b = await require("../../models/Batch").findById(bid).select("academicYear").lean();
    batchYears[bid] = b && b.academicYear;
  }
  for (const u of clean) {
    if (batchYears[String(u.standard)]) u.year = require("../../utils/feeHelpers").feeYearForMonth(u.month, batchYears[String(u.standard)]);
    const label = `${u.studentId} ${u.month} ${u.year}`;
    if (u.deleteAction) {
      const gone = await Fee.findOneAndDelete({ studentId: u.studentId, month: u.month, year: u.year, batch: u.standard, status: { $ne: NA_STATUS } });
      if (gone) deleted.push(`${label} (₹${gone.amount}${gone.receiptNo ? `, ${gone.receiptNo}` : ""}${gone.razorpay_payment_id ? `, Razorpay ${gone.razorpay_payment_id}` : ""})`);
      continue;
    }

    const studentObj = await User.findOne({ studentId: u.studentId, batch: u.standard }).populate("batch");
    if (!studentObj) { skipped.push(`${label} (student not in batch)`); continue; }

    let fee = await Fee.findOne({ studentId: u.studentId, month: u.month, year: u.year, batch: u.standard });
    if (fee && fee.status === NA_STATUS) { skipped.push(`${label} (month is N/A)`); continue; }

    if (fee) {
      const sameDay = fee.datePaid && new Date(fee.datePaid).toISOString().slice(0, 10) === u.datePaid.toISOString().slice(0, 10);
      if (fee.status === "Paid" && fee.amount === u.amount && fee.method === u.method && sameDay) { unchanged.push(label); continue; }
      fee.amount = u.amount;
      fee.method = u.method;
      fee.datePaid = u.datePaid;
      fee.status = "Paid";
      fee.studentEmail = studentObj.email || "";
      fee.userRef = studentObj._id;
    } else {
      fee = new Fee({
        studentId: u.studentId,
        studentName: studentObj.studentName,
        studentEmail: studentObj.email || "",
        userRef: studentObj._id,
        batch: u.standard,
        month: u.month,
        year: u.year,
        amount: u.amount,
        method: u.method,
        datePaid: u.datePaid,
        status: "Paid",
      });
    }
    const savedFee = await fee.save();
    saved.push(`${label} (₹${u.amount} ${u.method})`);

    if (studentObj.email && u.amount > 0) {
      sendFeeReceipt(studentObj.email, studentObj.studentName, u.month, u.year, u.amount, {
        fee: savedFee.toObject(),
        student: studentObj.toObject ? studentObj.toObject() : studentObj,
      }).catch(err => console.error(`[Bulk Save] Error sending receipt to ${studentObj.email}:`, err));
    }
  }
  return { ok: true, saved, deleted, skipped, unchanged };
};

function bulkFeeAuditText(r, suffix = "") {
  const cap = (a) => a.slice(0, 25).join("; ") + (a.length > 25 ? `; +${a.length - 25} more` : "");
  const parts = [];
  if (r.saved.length) parts.push(`saved ${r.saved.length}: ${cap(r.saved)}`);
  if (r.deleted.length) parts.push(`DELETED ${r.deleted.length}: ${cap(r.deleted)}`);
  if (r.skipped.length) parts.push(`skipped ${r.skipped.length}: ${cap(r.skipped)}`);
  return `Bulk fee save${suffix}: ${parts.join(" | ") || "no changes"}${r.unchanged.length ? ` (${r.unchanged.length} unchanged)` : ""}`;
}
exports.bulkFeeAuditText = bulkFeeAuditText;

exports.processBulkSave = async (req, res) => {
  try {
    const { updates } = req.body || {};
    if (!Array.isArray(updates) || updates.length > 2000) {
      return res.status(400).json({ success: false, message: "Invalid updates data." });
    }
    const r = await exports.applyBulkFeeUpdates(updates, req.viewingBatches);
    if (!r.ok) {
      return res.status(400).json({ success: false, message: `Nothing was saved. ${r.errors.slice(0, 5).join("; ")}${r.errors.length > 5 ? ` (+${r.errors.length - 5} more)` : ""}` });
    }
    await logAudit(req, {
      action: "BULK_UPDATE",
      entityType: "Fee",
      details: bulkFeeAuditText(r),
      academicYear: req.viewingYear
    });
    const note = r.skipped.length ? ` ${r.skipped.length} skipped (${r.skipped.slice(0, 3).join("; ")}${r.skipped.length > 3 ? "..." : ""}).` : "";
    res.json({ success: true, message: `Bulk fees updated: ${r.saved.length} saved, ${r.deleted.length} deleted.${note}` });
  } catch (err) {
    console.error("Error saving bulk fees:", err);
    res.status(500).json({ success: false, message: "Error saving bulk fees" });
  }
};

exports.downloadFeeCollectionSheet = async (req, res) => {
  try {
    const month = req.query.month;
    const year = req.query.calendarYear || req.query.year;
    if (!month || !year) {
      return renderError(req, res, 400, "Month and Year are required.");
    }

    const { ACADEMIC_MONTHS } = require("../../utils/constants");
    const monthIndex = ACADEMIC_MONTHS.indexOf(month);
    let nextMonth = "Month";
    if (monthIndex !== -1 && monthIndex < ACADEMIC_MONTHS.length - 1) {
      nextMonth = ACADEMIC_MONTHS[monthIndex + 1];
    } else if (monthIndex === ACADEMIC_MONTHS.length - 1) {
      nextMonth = ACADEMIC_MONTHS[0]; // Next academic year's first month
    }

    const Batch = require("../../models/Batch");
    const User = require("../../models/User");
    const Teacher = require("../../models/Teacher");
    const { sortStudentsByBatchAndId } = require("../../utils/sortHelpers");
    const { generateFeeCollectionSheetPDF } = require("../../utils/pdfUtils");

    const Fee = require("../../models/Fee");

    const batches = await Batch.find({ academicYear: req.viewingYear });
    const batchIds = batches.map(b => b._id);
    
    const students = await User.find({ batch: { $in: batchIds } }).populate('batch').lean();
    students.sort(sortStudentsByBatchAndId);

    const teachers = await Teacher.find({ isActive: true }).lean();

    const fees = await Fee.find({ month, year, status: { $in: ["Paid", NA_STATUS] }, batch: { $in: batchIds } }).lean();
    // studentId alone is ambiguous across batches — key by (studentId, batch) so a
    // student in one batch never shows another same-ID student's fee status.
    const feeByStudent = {};
    fees.forEach(f => {
       feeByStudent[`${f.studentId}|${f.batch}`] = f;
    });

    const sheetStudents = students;

    const data = {
      month,
      year,
      nextMonth,
      students: sheetStudents,
      teachers,
      feeByStudent,
      selectedYearStr: req.viewingYear,
      maxPages: parseInt(req.query.maxPages) || 2
    };

    await generateFeeCollectionSheetPDF(data, res, "inline");

  } catch (err) {
    console.error("Error generating fee collection sheet:", err);
    renderError(req, res, 500, "Error generating PDF");
  }
};

exports.downloadFeeSummaryTeacher = async (req, res) => {
  try {
    const studentId = req.params.id;
    const User = require("../../models/User");
    const Fee = require("../../models/Fee");
    const { generateFeeSummaryPDF } = require("../../utils/pdfUtils");

    const student = await User.findById(studentId).populate('batch').lean();
    if (!student) return renderError(req, res, 404, "Student not found");
    if (!student.batch) return renderError(req, res, 400, "This student has no batch assigned.");

    const months = [
      "May", "June", "July", "August", "September", "October",
      "November", "December", "January", "February", "March", "April"
    ];

    const calendarToAcademic = {
      4: 0, 5: 1, 6: 2, 7: 3, 8: 4, 9: 5,
      10: 6, 11: 7, 0: 8, 1: 9, 2: 10, 3: 11,
    };

    const now = istNow();
    const currentMonthIndex = now.getMonth();
    const currentAcademicIndex = calendarToAcademic[currentMonthIndex];
    const FEE_DUE_DAY = 10;
    const monthsElapsed = require("../../utils/feeHelpers").monthsElapsedFor(student.batch && student.batch.academicYear, now);

    let academicStartYear;
    if (student.batch && student.batch.academicYear) {
      academicStartYear = parseInt(student.batch.academicYear.split("-")[0]);
    } else {
      academicStartYear = currentMonthIndex >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    }

    const yearForMonthIndex = (idx) =>
      idx < 8 ? academicStartYear : academicStartYear + 1;

    const fees = await Fee.find({ studentId: student.studentId, batch: student.batch._id }).lean();

    const feesByMonth = months.map((month, idx) => {
      const feeYear = yearForMonthIndex(idx);
      const feeRecord = fees.find(
        (f) => f.month === month && Number(f.year) === feeYear
      );

      if (feeRecord && feeRecord.status === NA_STATUS) {
        // Month does not apply to this student (joined mid-year / on a break).
        return {
          month,
          amount: 0,
          status: "N/A",
          reason: feeRecord.naReason || "",
          datePaid: null,
          year: feeYear,
        };
      } else if (feeRecord) {
        return {
          _id: feeRecord._id,
          month,
          amount: Number(feeRecord.amount || 0),
          status: feeRecord.status || "Paid",
          datePaid: feeRecord.datePaid,
          year: feeYear,
        };
      } else if (idx < monthsElapsed) {
        return {
          month,
          amount: Number(student.monthlyFee || 0),
          status: "Due",
          datePaid: null,
          year: feeYear,
        };
      } else {
        return {
          month,
          amount: Number(student.monthlyFee || 0),
          status: "Not Yet Due",
          datePaid: null,
          year: feeYear,
        };
      }
    });

    const monthlyFee = Number(student.monthlyFee || 0);
    const dueMonthsCount = feesByMonth.filter((f) => f.status === "Due").length;
    const totalDue = monthlyFee * dueMonthsCount;

    await generateFeeSummaryPDF(student, feesByMonth, totalDue, res, "inline");
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error generating fee summary");
  }
};

exports.sendFeeReminderEmail = async (req, res) => {
  try {
    const { studentId, studentName, email, month, balance } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: "Student has no email address" });
    }
    
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    await sendFeeReminder(email, studentName, month, balance, studentId, baseUrl, { academicYear: req.viewingYear, studentRef: studentId });
    
    res.json({ success: true });
  } catch (err) {
    console.error("Error sending fee reminder:", err);
    res.status(500).json({ success: false, message: "Failed to send email" });
  }
};

exports.deleteFee = async (req, res) => {
  try {
    const feeId = req.params.id;
    const fee = await Fee.findById(feeId);
    if (!fee) {
      req.session.error = "Fee record not found.";
      return res.redirect('/teacher/manage_fees');
    }
    if (!(req.viewingBatches || []).map(String).includes(String(fee.batch))) {
      req.session.error = "You are not allowed to delete this fee record.";
      return res.redirect('/teacher/manage_fees');
    }

    await Fee.findByIdAndDelete(feeId);
    
    await logAudit(req, {
      action: "DELETE",
      entityType: "Fee",
      entityId: feeId,
      details: `Deleted fee record for ${fee.studentName} (${fee.studentId}): ${fee.month} ${fee.year}, ₹${fee.amount}, ${fee.status}${fee.method ? `, ${fee.method}` : ""}${fee.datePaid ? `, paid ${new Date(fee.datePaid).toISOString().slice(0, 10)}` : ""}${fee.receiptNo ? `, receipt ${fee.receiptNo}` : ""}${fee.razorpay_payment_id ? `, Razorpay ${fee.razorpay_payment_id}` : ""}`,
      academicYear: req.viewingYear
    });

    req.session.success = fee.razorpay_payment_id
      ? "Fee record deleted. It was paid online (Razorpay), so the student may be able to pay that month again: refund the payment in Razorpay if it should not stand."
      : "Fee record deleted successfully.";
    res.redirect('/teacher/manage_fees');
  } catch (err) {
    console.error("Error deleting fee:", err);
    req.session.error = "Failed to delete fee record.";
    res.redirect('/teacher/manage_fees');
  }
};
