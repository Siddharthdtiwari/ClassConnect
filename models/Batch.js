const mongoose = require("mongoose");
const { cleanText } = require("../utils/inputClean");

const batchSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      set: cleanText(100), // no markup in names that pages print
    },
    academicYear: {
      type: String,
      required: true,
      index: true,
      match: [/^\d{4}-\d{2}$/, "academicYear must be in format YYYY-YY (e.g. 2025-26)"],
    },
    description: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    whatsappLink: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

batchSchema.index({ name: 1, academicYear: 1 }, { unique: true });

// Every list of batches comes back in class order (Pre-Primary, Class 1 ... Class 9, Class 10, ...), never 1, 10, 2.
const { getBatchOrderValue } = require("../utils/sortHelpers");
const naturalName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
batchSchema.post("find", function (docs) {
  if (!Array.isArray(docs) || docs.length < 2 || this.getOptions().sort || this._mongooseOptions?.distinct) return;
  docs.sort((a, b) => (getBatchOrderValue(a.name) - getBatchOrderValue(b.name)) || naturalName.compare(a.name || "", b.name || ""));
});

module.exports = mongoose.model("Batch", batchSchema);