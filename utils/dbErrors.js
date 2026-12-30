// Turns database errors caused by the user's input (duplicate, wrong type, failed rule) into a clear 400
// instead of a vague 500. Returns null for anything else, so real server faults still show as 500.
function friendlyDbError(err, what = 'record') {
  if (!err) return null;
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    return { status: 400, message: field ? `This ${what} already exists (same ${field}).` : `This ${what} already exists.` };
  }
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    return { status: 400, message: (first && first.message) || 'Some details are not valid.' };
  }
  if (err.name === 'CastError') return { status: 400, message: `"${err.path || 'A field'}" has an invalid value.` };
  return null;
}
module.exports = { friendlyDbError };
