const mongoose = require("mongoose");
const { cleanText, cleanMultiline, cleanMobile, cleanUrl, cleanPaperRef } = require("../utils/inputClean");

const userSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true, trim: true, set: cleanText(100) },
    email: { type: String, trim: true, lowercase: true, set: cleanText(120) },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    mobileNo: { type: String, required: true, trim: true, set: cleanMobile },
    // A batch (e.g. "6th") can be run as two separate sessions in the same
    // standard -- this subdivides it without needing a whole extra Batch.
    session: { type: String, enum: ["Morning", "Evening", "NA"], default: "NA" },
    profilePhoto: { type: String },
    points: { type: Number, default: 0, min: 0 },
    // Teacher-approved remark printed on the report card (two short lines).
    reportRemark: { type: String, default: "", trim: true, maxlength: 320, set: cleanMultiline(320) },
    monthlyFee: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    admissionDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.index({ studentId: 1, batch: 1 }, { unique: true });
userSchema.index({ batch: 1 });
userSchema.index({ createdAt: -1 });

userSchema.statics.recalculatePoints = async function(batchId) {
  const Score = mongoose.model("Score");
  const scores = await Score.find({ batch: batchId });
  const pointsMap = {};
  scores.forEach(s => {
    pointsMap[s.studentId] = (pointsMap[s.studentId] || 0) + Math.round(s.percentage || 0);
  });
  
  const users = await this.find({ batch: batchId });
  const ops = users.map(u => ({
    updateOne: {
      filter: { _id: u._id },
      update: { $set: { points: pointsMap[u.studentId] || 0 } }
    }
  }));
  if (ops.length > 0) {
    await this.bulkWrite(ops);
  }
};

module.exports = mongoose.model("User", userSchema);
