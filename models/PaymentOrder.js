const mongoose = require("mongoose");

// One document per Razorpay order we create. It is what ties a payment to the student
// who started it, fixes the amount and the months it may settle, and makes recording
// idempotent (verify-payment and the webhook can both run; only one will record).
const paymentOrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true },
    amount: { type: Number, required: true, min: 1 }, // rupees, always monthsCount x monthlyFee
    monthlyFee: { type: Number, required: true, min: 1 },
    monthsCount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["created", "processing", "recorded", "failed"],
      default: "created",
    },
    paymentId: { type: String },
    // Months this payment settles. Fixed the first time recording starts so a retry or a
    // replay can never move on to later months.
    months: [{ _id: false, month: String, year: Number }],
    processingAt: { type: Date },
    recordedAt: { type: Date },
    source: { type: String, enum: ["verify", "webhook"] },
    error: { type: String, default: "" },
  },
  { timestamps: true }
);

paymentOrderSchema.index({ paymentId: 1 }, { unique: true, sparse: true });
paymentOrderSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("PaymentOrder", paymentOrderSchema);
