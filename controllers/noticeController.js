const mongoose = require("mongoose");
const Notice = require("../models/Notice");
const Batch = require("../models/Batch");
const User = require("../models/User");

const DAYS = [1, 3, 7, 14, 30, 60];
const isId = (v) => mongoose.Types.ObjectId.isValid(v);
const unique = (a) => [...new Set((Array.isArray(a) ? a : []).map(String))];

// What a student can see: notices for everyone, for their batch, or for them personally; not yet expired.
exports.visibleToStudent = (student, extra = {}) => {
  const batchId = student.batch && (student.batch._id || student.batch);
  const or = [{ audienceType: "all" }, { audienceType: "selected", students: student._id }];
  if (batchId) or.push({ audienceType: "selected", batches: batchId });
  return { expiresAt: { $gt: new Date() }, $or: or, ...extra };
};

exports.listForStudent = async (req, res) => {
  const notices = await Notice.find(exports.visibleToStudent(req.user))
    .sort({ createdAt: -1 }).limit(20)
    .select("title message createdByName createdAt expiresAt").lean();
  res.json({ notices });
};

// Staff see every notice, with who it went to, so two teachers do not send the same thing twice.
exports.listForStaff = async (req, res) => {
  const notices = await Notice.find({}).sort({ createdAt: -1 }).limit(100).lean();
  const batchIds = unique(notices.flatMap((n) => n.batches));
  const batches = batchIds.length ? await Batch.find({ _id: { $in: batchIds } }).select("name").lean() : [];
  const bName = Object.fromEntries(batches.map((b) => [String(b._id), b.name]));
  const studentCount = Object.fromEntries(notices.map((n) => [String(n._id), (n.students || []).length]));
  const role = req.teacher.role;
  res.json({
    notices: notices.map((n) => ({
      _id: n._id, title: n.title, message: n.message, audienceType: n.audienceType,
      audience: n.audienceType === "all" ? "All students"
        : [...(n.batches || []).map((b) => bName[String(b)] || "A batch"), ...(studentCount[String(n._id)] ? [`${studentCount[String(n._id)]} student${studentCount[String(n._id)] === 1 ? "" : "s"}`] : [])].join(", "),
      createdByName: n.createdByName, createdAt: n.createdAt, expiresAt: n.expiresAt,
      active: new Date(n.expiresAt) > new Date(),
      canDelete: n.createdBy === req.teacher.teacherId || role === "owner" || role === "admin",
    })),
  });
};

exports.create = async (req, res) => {
  const b = req.body || {};
  const title = String(b.title || "").trim();
  const message = String(b.message || "").replace(/\r\n?/g, "\n").trim();
  if (!title) return res.status(400).json({ error: "Write a title for the notice." });
  if (!message) return res.status(400).json({ error: "Write the notice message." });
  if (title.length > 100) return res.status(400).json({ error: "The title can be up to 100 characters." });
  if (message.length > 1000) return res.status(400).json({ error: "The message can be up to 1000 characters." });
  const audienceType = b.audienceType === "all" ? "all" : (["selected", "batches", "students"].includes(b.audienceType) ? "selected" : "");
  if (!audienceType) return res.status(400).json({ error: "Choose who should see this notice." });
  const days = DAYS.includes(Number(b.days)) ? Number(b.days) : 14;

  let batches = [], students = [];
  if (audienceType === "selected") {
    batches = unique(b.batches).filter(isId);
    students = unique(b.students).filter(isId);
    if (!batches.length && !students.length) return res.status(400).json({ error: "Tick at least one batch or student, or choose all students." });
    if (batches.length > 100) return res.status(400).json({ error: "Too many batches selected." });
    if (batches.length && (await Batch.countDocuments({ _id: { $in: batches } })) !== batches.length) return res.status(400).json({ error: "One of the batches no longer exists." });
    if (students.length > 500) return res.status(400).json({ error: "Too many students selected. Choose a batch instead." });
    if (students.length && (await User.countDocuments({ _id: { $in: students } })) !== students.length) return res.status(400).json({ error: "One of the students no longer exists." });
  }

  const notice = await Notice.create({
    title, message, audienceType, batches, students,
    createdBy: req.teacher.teacherId, createdByName: req.teacher.teacherName,
    expiresAt: new Date(Date.now() + days * 86400000),
  });
  // How many active students will see it (for the "Sent to N students" message).
  let recipients = 0;
  try {
    const act = { isActive: { $ne: false } };
    if (audienceType === "all") recipients = await User.countDocuments({ ...act });
    else recipients = await User.countDocuments({ ...act, $or: [{ _id: { $in: students } }, { batch: { $in: batches } }] });
  } catch (e) { recipients = 0; }
  res.json({ success: true, notice, recipients });
};

exports.remove = async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ error: "Notice not found." });
  const n = await Notice.findById(req.params.id);
  if (!n) return res.status(404).json({ error: "Notice not found." });
  const role = req.teacher.role;
  if (n.createdBy !== req.teacher.teacherId && role !== "owner" && role !== "admin") return res.status(403).json({ error: "Only the teacher who sent it, or an admin, can delete a notice." });
  await n.deleteOne();
  res.json({ success: true });
};
