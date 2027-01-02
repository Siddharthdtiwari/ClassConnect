const mongoose = require("mongoose");

const scoreSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    userRef: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    testId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Test",
      required: true,
    },
    testName: { type: String, required: true },
    score: { type: Number, required: true, min: 0 },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    // The mark the student was last emailed about; differs from `score` while a Notify is pending.
    notifiedScore: { type: Number, default: null },
  },
  { timestamps: true }
);

const { calculatePercentage } = require("../utils/constants");

scoreSchema.pre("save", async function () {
  {
    const Test = mongoose.model("Test");
    const test = await Test.findById(this.testId);

    if (test) {
      this.percentage = calculatePercentage(this.score, test.totalMarks);
    }
  }
});

scoreSchema.index({ studentId: 1, batch: 1 });
scoreSchema.index({ batch: 1 });
// One score per student per test. If the database already holds duplicates this index cannot be built (it is skipped and
// logged, nothing breaks). Check with `node tools/check-score-duplicates.js` (read only) before the first deploy.
scoreSchema.index({ testId: 1, studentId: 1 }, { unique: true });
scoreSchema.index({ testId: 1, batch: 1 });
scoreSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Score", scoreSchema);
