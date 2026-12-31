const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    date: { type: Date, required: true, index: true },
    records: [
      {
        studentId: { type: String, required: true },
        userRef: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        status: { type: String, enum: ["P", "A", "H"], required: true },
      },
    ],
  },
  { timestamps: true }
);

attendanceSchema.index({ batch: 1, date: 1 }, { unique: true });
attendanceSchema.index({ createdAt: -1 });

// Phone notification "marked present/absent today" for records that are new or changed, today only.
attendanceSchema.pre("save", async function () {
  this.$locals.prev = null;
  if (!this.isNew) {
    const old = await mongoose.model("Attendance").findById(this._id).select("records").lean();
    this.$locals.prev = new Map(((old && old.records) || []).map((r) => [r.studentId, r.status]));
  } else {
    this.$locals.prev = new Map();
  }
});
attendanceSchema.post("save", function (doc) {
  try {
    const push = require("../services/pushService");
    if (!push.isTodayIST(doc.date)) return;
    const prev = doc.$locals.prev || new Map();
    const byStatus = { P: [], A: [] };
    for (const r of doc.records) {
      if (prev.get(r.studentId) === r.status) continue;
      if (byStatus[r.status]) byStatus[r.status].push(r.studentId);
    }
    if (byStatus.P.length) push.sendToStudents(doc.batch, byStatus.P, { title: "Attendance", body: "You were marked present today.", data: { screen: "attendance" } });
    if (byStatus.A.length) push.sendToStudents(doc.batch, byStatus.A, { title: "Attendance", body: "You were marked absent today.", data: { screen: "attendance" } });
  } catch (e) { console.error("[push] attendance:", e.message); }
});

module.exports = mongoose.model("Attendance", attendanceSchema);
