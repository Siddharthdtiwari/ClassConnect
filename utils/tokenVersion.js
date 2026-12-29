const crypto = require('crypto');
// A short fingerprint of the stored password hash. It is put in login tokens and compared on every request, so a token
// stops working as soon as the password is changed or reset. Tokens issued before this existed have no fingerprint and
// keep working until they expire (so the phone app is not logged out all at once).
module.exports = {
  pwVersion: (doc) => crypto.createHash('sha256').update(String((doc && doc.password) || '')).digest('hex').slice(0, 12),
};
