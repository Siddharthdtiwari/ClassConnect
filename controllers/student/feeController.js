const mongoose = require("mongoose");
const { istNow } = require("../../utils/istDate");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const User = require("../../models/User");
const Fee = require("../../models/Fee");
const PaymentOrder = require("../../models/PaymentOrder");
const { NA_STATUS } = require("../../utils/feeHelpers");
const { logAudit } = require("../../utils/auditService");
const { sendFeeReceipt } = require("../../utils/emailService");
const { generateReceiptPDF, generateFeeSummaryPDF } = require("../../utils/pdfUtils");
const { renderError } = require("../../utils/renderError");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// logAudit reads the actor from req.session on the web portal — that's already
// populated at login. The JWT mobile API has no session at all, so calls from
// there need an explicit override built from req.user instead.
function studentAttribution(req, student) {
  if (req.session?.userId) return {};
  const s = student || req.user;
  if (!s) return {};
  return { performedBy: s.studentName, performedById: s.studentId, userRole: "Student" };
}

exports.renderFeePayment = async (req, res) => {
  try {
    const student = await User.findById(req.session.userId).populate('batch').lean();
    if (!student) return renderError(req, res, 404, "Student not found");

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
    const monthsElapsed =
      now.getDate() >= FEE_DUE_DAY
        ? currentAcademicIndex + 1
        : currentAcademicIndex;

    // Use batch's academic year if available (e.g. "2025-26"), otherwise fallback to current time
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
    const aheadMonthsCount = feesByMonth.filter((f) => f.status === "Not Yet Due").length;

    res.render("student/fee_payment", {
      student,
      feesByMonth,
      totalDue,
      dueMonthsCount,
      aheadMonthsCount,
      monthlyFee,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error loading fee payment");
  }
};

// ---------- Online payment (Razorpay) ----------
// Rules enforced here, regardless of what the browser or the mobile app sends:
//  * the amount of an order is decided and checked on the server: a whole number of
//    months (n x the student's monthly fee), at most the number of months currently due;
//  * every order is stored (PaymentOrder) against the student who created it, and a
//    payment is only ever recorded for the student who owns that order;
//  * the amount Razorpay actually captured must equal the order amount;
//  * recording is idempotent: the months are fixed once, and a replay, a retry or the
//    webhook arriving as well can never credit anything twice.

const MONTHS = [
  "May", "June", "July", "August", "September", "October",
  "November", "December", "January", "February", "March", "April",
];
const CALENDAR_TO_ACADEMIC = { 4: 0, 5: 1, 6: 2, 7: 3, 8: 4, 9: 5, 10: 6, 11: 7, 0: 8, 1: 9, 2: 10, 3: 11 };
const FEE_DUE_DAY = 10;
const PROCESSING_STALE_MS = 2 * 60 * 1000;

// Months that are currently due for a student: elapsed months with no fee row at all
// (a Paid, Pending or N/A row settles the month). Same rule the fee page shows.
async function getDueMonths(student, now = istNow(), includeFuture = false) {
  const currentAcademicIndex = CALENDAR_TO_ACADEMIC[now.getMonth()];
  const monthsElapsed = now.getDate() >= FEE_DUE_DAY ? currentAcademicIndex + 1 : currentAcademicIndex;
  const academicStartYear = student.batch && student.batch.academicYear
    ? parseInt(student.batch.academicYear.split("-")[0], 10)
    : (now.getMonth() >= 4 ? now.getFullYear() : now.getFullYear() - 1);
  const yearFor = (idx) => (idx < 8 ? academicStartYear : academicStartYear + 1);

  const fees = await Fee.find({ studentId: student.studentId, batch: student.batch._id }).select("month year").lean();
  const due = [];
  for (let idx = 0; idx < MONTHS.length; idx++) {
    // Overdue months first, then (when asked) the months not yet due, so paying ahead
    // always settles the earliest unsettled month first.
    if (idx >= monthsElapsed && !includeFuture) break;
    const year = yearFor(idx);
    if (!fees.some((f) => f.month === MONTHS[idx] && Number(f.year) === year)) {
      due.push({ month: MONTHS[idx], year });
    }
  }
  return due;
}

function payerIdOf(req) {
  return req.session?.userId || (req.user && req.user._id) || null;
}

exports.createOrder = async (req, res) => {
  try {
    const payerId = payerIdOf(req);
    const student = payerId ? await User.findById(payerId).populate("batch").lean() : null;
    if (!student || !student.batch) {
      return res.status(400).json({ error: "Your account is not set up for online payment. Please contact the centre." });
    }

    const monthlyFee = Number(student.monthlyFee || 0);
    if (!Number.isInteger(monthlyFee) || monthlyFee <= 0) {
      return res.status(400).json({ error: "Your monthly fee is not set yet. Please contact the centre." });
    }
    const amount = Number(req.body.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }
    if (amount % monthlyFee !== 0) {
      return res.status(400).json({ error: `Amount must be a whole number of months (multiples of \u20B9${monthlyFee}).` });
    }
    const monthsCount = amount / monthlyFee;
    // Paying ahead is allowed: any unsettled month of this academic year, earliest first.
    const payable = await getDueMonths(student, istNow(), true);
    if (payable.length === 0) {
      return res.status(400).json({ error: "Every month of this year is already settled." });
    }
    if (monthsCount > payable.length) {
      return res.status(400).json({ error: `Only ${payable.length} month(s) are left to pay this year (\u20B9${payable.length * monthlyFee}).` });
    }

    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `rc_${Date.now()}`,
      notes: { studentId: String(student.studentId), userId: String(student._id) },
    });
    if (!order || !order.id) {
      return res.status(500).json({ status: "failure", message: "Error creating order" });
    }

    await PaymentOrder.create({
      orderId: order.id,
      userId: student._id,
      batch: student.batch._id,
      amount,
      monthlyFee,
      monthsCount,
    });

    await logAudit(req, {
      action: "SYSTEM_ACTION",
      entityType: "Fee",
      details: `Payment order created for \u20B9${amount} (${monthsCount} month(s)) by ${student.studentName} \u2014 order ${order.id}`,
      academicYear: student.batch.academicYear || "N/A",
      ...studentAttribution(req, student),
    });

    res.json(order);
  } catch (error) {
    console.error("Error in /create-order:", error);
    res.status(500).json({ status: "failure", message: "Server Error" });
  }
};

/**
 * Record a captured payment against its order. Safe to call any number of times, from
 * verify-payment and from the webhook, concurrently or not.
 * Returns { state }: recorded | busy | unknown | mismatch | failed.
 */
async function recordCapturedPayment({ req, order, payment, source, attribution }) {
  // Cross-checks between what we asked for and what Razorpay says it captured.
  // "authorized" means the bank approved it but Razorpay has not captured it yet (it usually
  // captures within moments). Treat it as still in progress, not as a failure.
  if (payment.status === "authorized") return { state: "busy" };
  if (payment.status !== "captured") return { state: "mismatch", reason: `payment status ${payment.status}` };
  if (payment.order_id !== order.orderId) return { state: "mismatch", reason: "payment belongs to another order" };
  if (Number(payment.amount) !== order.amount * 100) return { state: "mismatch", reason: "captured amount differs from the order" };

  if (order.status === "recorded") return { state: "recorded" };

  const claimed = await PaymentOrder.findOneAndUpdate(
    {
      orderId: order.orderId,
      $or: [
        { status: { $in: ["created", "failed"] } },
        { status: "processing", processingAt: { $lt: new Date(Date.now() - PROCESSING_STALE_MS) } },
      ],
    },
    { $set: { status: "processing", processingAt: new Date(), paymentId: payment.id, source, error: "" } },
    { new: true }
  );
  if (!claimed) {
    const current = await PaymentOrder.findOne({ orderId: order.orderId }).lean();
    return { state: current && current.status === "recorded" ? "recorded" : "busy" };
  }

  let student;
  try {
    student = await User.findById(claimed.userId).populate("batch");
    if (!student || !student.batch) throw new Error("Student or batch no longer exists.");

    // Fix the months once; a retry reuses them.
    let months = (claimed.months || []).map((m) => ({ month: m.month, year: m.year }));
    if (months.length === 0) {
      const due = await getDueMonths(student, istNow(), true);
      months = due.slice(0, claimed.monthsCount);
      if (months.length === 0) {
        throw new Error("No months are due any more (already settled another way). Payment needs a manual refund or review.");
      }
      await PaymentOrder.updateOne({ _id: claimed._id }, { $set: { months } });
    }

    const baseId = payment.id;
    const created = [];
    const skipped = [];
    for (let i = 0; i < months.length; i++) {
      const { month, year } = months[i];
      const paymentRef = claimed.monthsCount > 1 ? `${baseId}-${i + 1}` : baseId;
      try {
        const fee = await new Fee({
          studentId: student.studentId,
          studentName: student.studentName,
          studentEmail: student.email || "",
          userRef: student._id,
          month,
          year,
          amount: claimed.monthlyFee,
          method: "Razorpay",
          status: "Paid",
          datePaid: new Date(),
          batch: student.batch._id,
          razorpay_payment_id: paymentRef,
        }).save();
        created.push(fee);
      } catch (err) {
        if (err && err.code === 11000) {
          // The month already has a row: ours from an earlier attempt (fine) or someone else's.
          const existing = await Fee.findOne({ studentId: student.studentId, batch: student.batch._id, month, year }).lean();
          if (!existing || existing.razorpay_payment_id !== paymentRef) skipped.push(`${month} ${year}`);
        } else {
          throw err;
        }
      }
    }

    const shortBy = claimed.monthsCount - months.length;
    if (shortBy > 0) {
      skipped.push(`${shortBy} month(s) beyond what was left to pay this year`);
    }

    await PaymentOrder.updateOne(
      { _id: claimed._id },
      { $set: { status: "recorded", recordedAt: new Date(), error: skipped.length ? `Skipped (already settled): ${skipped.join(", ")}` : "" } }
    );

    await logAudit(req, {
      action: "CREATE",
      entityType: "Fee",
      details: `Online payment of \u20B9${claimed.amount} recorded for ${student.studentName} \u2014 ${months.map((m) => m.month).join(", ")} (Razorpay ${baseId}, ${source})${skipped.length ? `. NEEDS REVIEW: ${skipped.join(", ")} were already settled, part of this payment may need a refund` : ""}`,
      academicYear: student.batch.academicYear || "N/A",
      ...(attribution || studentAttribution(req, student)),
    });

    if (student.email) {
      await Promise.allSettled(created.map((fee) =>
        sendFeeReceipt(student.email, student.studentName, fee.month, fee.year, fee.amount, {
          fee: fee.toObject(),
          student,
        })
      ));
    }
    return { state: "recorded" };
  } catch (err) {
    console.error("Recording captured payment failed:", err);
    await PaymentOrder.updateOne({ _id: claimed._id }, { $set: { status: "failed", error: String(err.message || err).slice(0, 300) } });
    await logAudit(req, {
      action: "SYSTEM_ACTION",
      entityType: "Fee",
      details: `Payment captured (order ${order.orderId}, payment ${payment.id}) but recording failed: ${err.message}. Needs manual reconciliation.`,
      academicYear: (student && student.batch && student.batch.academicYear) || "N/A",
      ...(attribution || studentAttribution(req, student)),
    });
    return { state: "failed" };
  }
}

exports.verifyPayment = async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const secret = process.env.RAZORPAY_KEY_SECRET;
  const payerId = payerIdOf(req);

  const isStr = (v) => typeof v === "string" && v.length > 0 && v.length < 100;
  if (!isStr(razorpay_order_id) || !isStr(razorpay_payment_id) || !isStr(razorpay_signature) || !secret) {
    return res.status(400).json({ status: "failure", message: "Invalid payment details." });
  }

  const expected = crypto.createHmac("sha256", secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
  const given = Buffer.from(razorpay_signature, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  const signatureOk = given.length === wanted.length && crypto.timingSafeEqual(given, wanted);

  const student = payerId ? await User.findById(payerId).populate("batch").lean() : null;
  const auditYear = (student && student.batch && student.batch.academicYear) || "N/A";

  if (!signatureOk) {
    console.warn(`Payment signature mismatch for order ${razorpay_order_id}.`);
    await logAudit(req, {
      action: "SYSTEM_ACTION",
      entityType: "Fee",
      details: `Payment verification FAILED \u2014 invalid signature (order ${razorpay_order_id}, payment ${razorpay_payment_id})`,
      academicYear: auditYear,
      ...studentAttribution(req, student),
    });
    return res.status(400).json({ status: "failure", message: "Invalid signature." });
  }

  // The order must exist and belong to the student who is verifying it.
  const order = await PaymentOrder.findOne({ orderId: razorpay_order_id });
  if (!order || !payerId || String(order.userId) !== String(payerId)) {
    await logAudit(req, {
      action: "SYSTEM_ACTION",
      entityType: "Fee",
      details: `Payment verification REJECTED \u2014 order ${razorpay_order_id} was not created by this student (payment ${razorpay_payment_id})`,
      academicYear: auditYear,
      ...studentAttribution(req, student),
    });
    return res.status(403).json({ status: "failure", message: "This payment does not belong to your account." });
  }

  let payment;
  try {
    payment = await razorpay.payments.fetch(razorpay_payment_id);
  } catch (err) {
    console.error("Razorpay payment fetch failed:", err);
    return res.status(202).json({ status: "pending", message: "We could not confirm your payment yet. If money was deducted it will be recorded automatically; otherwise contact the centre." });
  }

  const result = await recordCapturedPayment({ req, order, payment, source: "verify" });
  if (result.state === "recorded") {
    return res.json({ status: "success", orderId: razorpay_order_id, paymentId: razorpay_payment_id });
  }
  if (result.state === "mismatch") {
    await logAudit(req, {
      action: "SYSTEM_ACTION",
      entityType: "Fee",
      details: `Payment verification REJECTED \u2014 ${result.reason} (order ${razorpay_order_id}, payment ${razorpay_payment_id})`,
      academicYear: auditYear,
      ...studentAttribution(req, student),
    });
    return res.status(400).json({ status: "failure", message: "Payment could not be verified." });
  }
  // busy (another request is recording it) or failed (will be retried by the webhook / needs review)
  return res.status(202).json({
    status: "pending",
    message: "Your payment was received and is being recorded. Please check your fee page in a minute, or contact the centre quoting payment id " + razorpay_payment_id + ".",
  });
};

// Razorpay -> server notification. Records payments whose browser never came back to
// verify-payment (tab closed, network lost). Needs RAZORPAY_WEBHOOK_SECRET and the
// webhook (events payment.captured / order.paid) configured in the Razorpay dashboard.
exports.razorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: "Webhook not configured" });

  const signature = req.get("x-razorpay-signature");
  const raw = req.rawBody;
  if (!signature || !raw) return res.status(400).json({ error: "Bad request" });
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(400).json({ error: "Invalid signature" });

  const event = req.body && req.body.event;
  if (event !== "payment.captured" && event !== "order.paid") return res.json({ ok: true, ignored: event });
  const payment = req.body.payload && req.body.payload.payment && req.body.payload.payment.entity;
  if (!payment || !payment.order_id) return res.json({ ok: true, ignored: "no payment" });

  const order = await PaymentOrder.findOne({ orderId: payment.order_id });
  if (!order) return res.json({ ok: true, ignored: "unknown order" });

  const attribution = { performedBy: "Razorpay webhook", performedById: "razorpay", userRole: "System" };
  const result = await recordCapturedPayment({ req, order, payment, source: "webhook", attribution });
  if (result.state === "failed" || result.state === "busy") {
    // Non-2xx makes Razorpay retry later.
    return res.status(500).json({ ok: false, state: result.state });
  }
  res.json({ ok: true, state: result.state });
};

exports.downloadReceipt = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.feeId)) return renderError(req, res, 400, "Invalid Receipt ID");
    const fee = await Fee.findById(req.params.feeId).lean();
    if (!fee) return renderError(req, res, 404, "Receipt not found");
    const student = fee.userRef
      ? await User.findById(fee.userRef).populate('batch').lean()
      : await User.findOne({ studentId: fee.studentId, batch: fee.batch }).populate('batch').lean();
    await generateReceiptPDF(fee, student, res, "inline");
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error generating receipt");
  }
};

exports.viewReceipt = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.feeId)) return renderError(req, res, 400, "Invalid Receipt ID");
    const fee = await Fee.findById(req.params.feeId).lean();
    if (!fee) return renderError(req, res, 404, "Receipt not found");
    const student = fee.userRef
      ? await User.findById(fee.userRef).populate('batch').lean()
      : await User.findOne({ studentId: fee.studentId, batch: fee.batch }).populate('batch').lean();
    await generateReceiptPDF(fee, student, res, "inline");
  } catch (err) {
    console.error(err);
    renderError(req, res, 500, "Error generating receipt");
  }
};

exports.viewPublicReceipt = async (req, res) => {
  try {
    const { id, signature } = req.params;
    
    const expectedSignature = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(id).digest('hex');
    if (signature !== expectedSignature) {
      return renderError(req, res, 403, "Invalid or expired receipt link");
    }

    const fee = await Fee.findById(id).lean();
    if (!fee) return renderError(req, res, 404, "Receipt not found");
    const student = fee.userRef
      ? await User.findById(fee.userRef).populate('batch').lean()
      : await User.findOne({ studentId: fee.studentId, batch: fee.batch }).populate('batch').lean();
    await generateReceiptPDF(fee, student, res, "inline");
  } catch (err) {
    console.error("View public receipt error:", err);
    renderError(req, res, 500, "Error generating receipt");
  }
};

exports.downloadFeeSummary = async (req, res) => {
  try {
    const student = await User.findById(req.session.userId).populate('batch').lean();
    if (!student) return renderError(req, res, 404, "Student not found");
    if (!student.batch) return renderError(req, res, 400, "No batch is assigned to your account yet. Please contact your teacher.");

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
    const monthsElapsed =
      now.getDate() >= FEE_DUE_DAY
        ? currentAcademicIndex + 1
        : currentAcademicIndex;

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
