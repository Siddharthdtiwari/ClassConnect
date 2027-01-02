const mongoose = require("mongoose");
const { cleanText, cleanMultiline, cleanMobile, cleanUrl, cleanPaperRef } = require("../utils/inputClean");

const studyMaterialSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    subject: { type: String, required: true, trim: true, set: cleanText(80) },
    materialType: {
      type: String,
      required: true,
      enum: ["PDF", "Video", "Document", "Link", "Image", "textbook", "questionPaper", "notes"],
    },
    description: { type: String, trim: true, set: cleanMultiline(500) },
    filePath: { type: String, set: cleanUrl },
    url: { type: String, trim: true, set: cleanUrl },
  },
  { timestamps: true }
);

studyMaterialSchema.index({ batch: 1 });
studyMaterialSchema.index({ createdAt: -1 });

module.exports = mongoose.model("StudyMaterial", studyMaterialSchema);
