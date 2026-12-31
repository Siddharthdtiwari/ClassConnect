const mongoose = require("mongoose");

// One row per phone that has signed in to the app and allowed notifications.
const deviceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    token: { type: String, required: true, unique: true },
    platform: { type: String, default: "android" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Device", deviceSchema);
