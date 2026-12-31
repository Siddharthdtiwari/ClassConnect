const mongoose = require("mongoose");
const { cleanText, cleanMobile, cleanUrl, cleanPaperRef } = require("../utils/inputClean");

const testSchema = new mongoose.Schema(
  {
    testName: { type: String, required: true, trim: true, set: cleanText(120) },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    subject: { type: String, required: true, trim: true, set: cleanText(80) },
    topic: { type: String, required: true, trim: true, set: cleanText(160) },
    totalMarks: { type: Number, required: true, min: 1 },
    testDate: { type: Date, required: true },
    questionPaper: { type: String, required: false, set: cleanPaperRef },
    htmlContent: { type: String, default: "" },
    // Question paper locked for students until this moment (null = not locked). Marks stay visible.
    paperUnlockAt: { type: Date, default: null },
  },
  { timestamps: true }
);

testSchema.index({ batch: 1 });
testSchema.index({ testDate: -1 });
testSchema.index({ createdAt: -1 });

testSchema.pre("save", async function () {
  this._totalMarksChanged = this.isModified("totalMarks");
  // Last line of defence, whichever screen or route saved: marks already entered must still fit.
  if (this._totalMarksChanged && !this.isNew) {
    const n = await require("../utils/testMarks").marksAbove(this._id, this.totalMarks);
    if (n) throw new Error(require("../utils/testMarks").tooLowMessage(n, this.totalMarks));
  }
});

const { calculatePercentage } = require("../utils/constants");

testSchema.post("save", async function () {
  try {
    if (!this._totalMarksChanged) return;

    const Score = mongoose.model("Score");
    const scores = await Score.find({ testId: this._id });

    if (scores.length === 0) return;

    // Use bulkWrite for efficient batch updates
    const operations = scores.map((s) => ({
      updateOne: {
        filter: { _id: s._id },
        update: {
          $set: {
            percentage: calculatePercentage(s.score, this.totalMarks),
          },
        },
      },
    }));

    await Score.bulkWrite(operations);

    // Recalculate points for the affected batch
    const User = mongoose.model("User");
    await User.recalculatePoints(this.batch);
  } catch (err) {
    console.error("Error recalculating scores after test update:", err);
  }
});

testSchema.pre("save", function () { this.$locals.pushNew = this.isNew; });
testSchema.post("save", function (doc) {
  if (!doc.$locals.pushNew) return;
  const when = doc.testDate ? new Date(doc.testDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "";
  require("../services/pushService").sendToBatch(doc.batch, {
    title: "New test",
    body: `${doc.testName} (${doc.subject})${when ? " on " + when : ""}.`,
    data: { screen: "scores" },
  });
});

module.exports = mongoose.model("Test", testSchema);
