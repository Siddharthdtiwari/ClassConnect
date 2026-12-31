// A test's question paper can be locked until a set time (Test.paperUnlockAt). Marks and results stay visible.
// Students and the public link obey the lock; staff open papers with a "staff" signature that skips it.
const { signId } = require("./hashUtils");

const isLocked = (test, now = Date.now()) => !!(test && test.paperUnlockAt && new Date(test.paperUnlockAt).getTime() > now);
const staffSig = (id) => signId("staff:" + String(id));
const isStaffSig = (id, given) => !!given && String(given) === staffSig(id);

// The same test with the paper taken out when it is still locked (never send the paper link/HTML to a student early).
function maskIfLocked(test) {
  if (!isLocked(test)) return test;
  const t = Object.assign({}, test.toObject ? test.toObject() : test);
  delete t.questionPaper; delete t.htmlContent; delete t.sig; delete t.signature;
  t.hasPaper = false; t.locked = true; t.unlocksAt = t.paperUnlockAt;
  return t;
}

const istText = (d) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

module.exports = { isLocked, staffSig, isStaffSig, maskIfLocked, istText };
