// Ready-made WhatsApp messages for a parent: fee due, absence, latest marks. The teacher taps the link and WhatsApp opens with the text filled in.
// Nothing is sent from the server. The number is the student's one saved mobile number (there is no separate parent number).
const mongoose = require("mongoose");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Score = require("../models/Score");
const Test = require("../models/Test");
const { studentFeeDue } = require("./feeDue");

module.exports = async function whatsappMessage(req, res) {
  try {
    const type = String(req.query.type || "");
    if (!["fee", "absent", "marks"].includes(type)) return res.status(400).json({ error: "Choose fee, absent or marks." });
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Student not found" });
    const role = (req.session && req.session.role) || (req.teacher && req.teacher.role) || "teacher";
    if (type === "fee" && !["admin", "owner"].includes(role)) return res.status(403).json({ error: "Only the owner or an admin can send fee messages." });

    const s = await User.findById(req.params.id).populate("batch").lean();
    if (!s) return res.status(404).json({ error: "Student not found" });
    const mobile = String(s.mobileNo || "").replace(/\D/g, "").slice(-10);
    if (mobile.length !== 10) return res.status(400).json({ error: "This student has no valid mobile number saved." });
    const name = s.studentName;
    let text = "";

    if (type === "fee") {
      const due = await studentFeeDue(s);
      if (!due.amount) return res.status(400).json({ error: "Nothing is due for this student." });
      const m = due.months.length === 1 ? due.months[0] : `${due.months.length} months (${due.months[0]} to ${due.months[due.months.length - 1]})`;
      text = `Hello, this is a reminder that the fee for ${name} is pending: Rs ${due.amount.toLocaleString("en-IN")} for ${m}. Please pay at the earliest. Thank you.`;
    } else if (type === "absent") {
      const now = new Date(Date.now() + 19800000); // IST calendar via UTC getters
      const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const sheets = await Attendance.find({ batch: s.batch._id, date: { $gte: from } }).sort({ date: -1 }).select("date records").lean();
      const days = sheets.filter((sh) => sh.records.some((r) => r.studentId === s.studentId && r.status === "A")).map((sh) => new Date(sh.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }));
      if (!days.length) return res.status(400).json({ error: "No absence recorded this month." });
      text = `Hello, ${name} was absent on ${days.slice(0, 5).join(", ")}${days.length > 5 ? " and more" : ""} this month (${days.length} day${days.length === 1 ? "" : "s"}). Please let us know the reason. Thank you.`;
    } else {
      const sc = await Score.findOne({ studentId: s.studentId, batch: s.batch._id }).sort({ createdAt: -1 }).lean();
      if (!sc) return res.status(400).json({ error: "No marks entered yet." });
      const t = await Test.findById(sc.testId).select("totalMarks subject").lean();
      text = `Hello, ${name} scored ${sc.score}${t ? "/" + t.totalMarks : ""} (${Math.round(sc.percentage)}%) in ${sc.testName}${t && t.subject ? " (" + t.subject + ")" : ""}. Thank you.`;
    }
    res.json({ url: `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}`, text });
  } catch (err) {
    res.status(500).json({ error: "Could not prepare the message." });
  }
};
