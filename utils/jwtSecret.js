// Login tokens and one-time hand-over links are signed with JWT_SECRET; the permanent public receipt/report links keep using
// SESSION_SECRET, so changing or leaking one does not affect the other.
// Until JWT_SECRET is set on the server this is the same value as before (nothing changes). Once it is set, tokens issued
// with the old secret keep working (so nobody is logged out) until you set JWT_ACCEPT_OLD=0, about 30 days later.
const jwt = require("jsonwebtoken");

const signSecret = () => process.env.JWT_SECRET || process.env.SESSION_SECRET;

function verify(token) {
  try {
    return jwt.verify(token, signSecret());
  } catch (err) {
    if (process.env.JWT_SECRET && process.env.JWT_ACCEPT_OLD !== "0" && err && err.name === "JsonWebTokenError") {
      return jwt.verify(token, process.env.SESSION_SECRET); // token from before the split
    }
    throw err;
  }
}

module.exports = { signSecret, verify };
