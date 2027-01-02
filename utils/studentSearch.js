// Quick search used by the top bar on the website and the phone app: name, student ID or mobile number.
const User = require("../models/User");
const Batch = require("../models/Batch");

module.exports = async function studentSearch(req, res) {
  try {
    const q = String(req.query.q || "").trim().slice(0, 60);
    if (q.length < 2) return res.json({ students: [] });
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(safe, "i");
    const digits = q.replace(/\D/g, "");
    const or = [{ studentName: rx }, { studentId: rx }];
    if (digits.length >= 4) or.push({ mobileNo: new RegExp(digits) });
    const list = await User.find({ $or: or }).select("studentName studentId batch mobileNo isActive").populate({ path: "batch", select: "name academicYear" }).sort({ studentName: 1 }).limit(15).lean();
    res.json({ students: list.filter((s) => s.batch).map((s) => ({ _id: s._id, studentName: s.studentName, studentId: s.studentId, batch: s.batch.name, academicYear: s.batch.academicYear, mobileNo: s.mobileNo || "", isActive: s.isActive !== false })) });
  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
};
