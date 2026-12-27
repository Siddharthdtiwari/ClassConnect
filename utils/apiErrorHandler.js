// Error handler for the JSON APIs used by the React app. Without it a thrown error (a rejected upload, a bad id,
// anything unexpected) falls through to the website's HTML error page and the app shows a confusing parse error.
// Only messages we wrote ourselves (upload rules) reach the user; everything else gets a generic line and is logged.
module.exports = function apiErrorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = 500;
  let message = 'Something went wrong. Please try again.';
  if (err && err.name === 'MulterError') {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large. The limit is 4 MB.' : 'That file could not be uploaded.';
  } else if (err && typeof err.message === 'string' && /^Invalid file type/.test(err.message)) {
    status = 400;
    message = err.message + ' Use a PDF, Word document, JPG, PNG or WebP file.';
  } else if (err && (err.name === 'CastError' || err.name === 'ValidationError')) {
    status = 400;
    message = 'Some of the details are missing or not in the right format.';
  } else if (err && err.status >= 400 && err.status < 500 && err.expose) {
    status = err.status; message = err.message;
  } else {
    console.error('API error:', err && err.name, '-', err && err.message, '-', req.method, req.path);
  }
  res.status(status).json({ success: false, message });
};
