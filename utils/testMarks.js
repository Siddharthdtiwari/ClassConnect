// A test's total marks cannot go below a mark that is already entered: that mark would become more than 100%.
const mongoose = require("mongoose");
async function marksAbove(testId, newTotal) {
  const Score = mongoose.model("Score");
  return Score.countDocuments({ testId, score: { $gt: Number(newTotal) } });
}
const tooLowMessage = (n, total) => `${n} student${n === 1 ? " has" : "s have"} marks above ${total}. Raise the total marks, or correct those marks first.`;
module.exports = { marksAbove, tooLowMessage };
