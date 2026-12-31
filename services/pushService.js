// Phone notifications for students/parents, sent through Expo's push service.
// Never throws and never blocks a save: every caller is fire-and-forget.
const mongoose = require("mongoose");
require("../models/Device");
require("../models/User");

const EXPO_URL = "https://exp.host/--/api/v2/push/send";

function enabled() {
  return process.env.PUSH_ENABLED !== "0" && typeof fetch === "function";
}

async function sendToUsers(userIds, { title, body, data } = {}) {
  try {
    if (!enabled() || !userIds || !userIds.length) return 0;
    const Device = mongoose.model("Device");
    const devices = await Device.find({ user: { $in: userIds } }).select("token").lean();
    if (!devices.length) return 0;
    const messages = devices.map((d) => ({ to: d.token, sound: "default", title, body, data: data || {}, channelId: "default" }));
    let sent = 0;
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const res = await fetch(EXPO_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(chunk),
      });
      const json = await res.json().catch(() => ({}));
      const results = Array.isArray(json.data) ? json.data : [];
      const dead = [];
      results.forEach((r, idx) => {
        if (r.status === "ok") sent++;
        else if (r.details && r.details.error === "DeviceNotRegistered") dead.push(chunk[idx].to);
      });
      if (dead.length) await Device.deleteMany({ token: { $in: dead } });
    }
    return sent;
  } catch (err) {
    console.error("[push] failed:", err.message);
    return 0;
  }
}

async function sendToBatch(batchId, payload) {
  try {
    const User = mongoose.model("User");
    const ids = await User.find({ batch: batchId, isActive: { $ne: false } }).distinct("_id");
    return sendToUsers(ids, payload);
  } catch (err) {
    console.error("[push] batch failed:", err.message);
    return 0;
  }
}

async function sendToStudents(batchId, studentIds, payload) {
  try {
    if (!studentIds.length) return 0;
    const User = mongoose.model("User");
    const ids = await User.find({ batch: batchId, studentId: { $in: studentIds } }).distinct("_id");
    return sendToUsers(ids, payload);
  } catch (err) {
    console.error("[push] students failed:", err.message);
    return 0;
  }
}

const istDay = (d) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
const isTodayIST = (d) => istDay(d) === istDay(Date.now());

module.exports = { sendToUsers, sendToBatch, sendToStudents, isTodayIST };
