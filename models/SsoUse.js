const mongoose = require("mongoose");
// One row per hand-over link that has been used. The unique id makes a link work only once; rows delete themselves.
const schema = new mongoose.Schema({
  jti: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now, expires: 300 },
});
module.exports = mongoose.model("SsoUse", schema);
