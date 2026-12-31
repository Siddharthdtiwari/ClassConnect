const mongoose = require("mongoose");
const { cleanText, cleanMultiline } = require("../utils/inputClean");

// A notice a teacher sends to students: everyone, some batches, or some individual students.
const noticeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100, set: cleanText(100) },
    message: { type: String, required: true, trim: true, maxlength: 1000, set: cleanMultiline(1000) },
    audienceType: { type: String, enum: ["all", "selected"], required: true }, // "selected" = the batches and/or students listed below,
    batches: [{ type: mongoose.Schema.Types.ObjectId, ref: "Batch" }],
    students: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    createdBy: { type: String, required: true }, // teacherId
    createdByName: { type: String, required: true, trim: true, set: cleanText(100) },
    expiresAt: { type: Date, required: true }, // students stop seeing it after this
  },
  { timestamps: true }
);

noticeSchema.index({ expiresAt: 1, createdAt: -1 });
noticeSchema.index({ batches: 1 });
noticeSchema.index({ students: 1 });

module.exports = mongoose.model("Notice", noticeSchema);
