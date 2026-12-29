// Query values that the old pages printed into scripts and URLs. Anything that is not a plain academic year or a
// plain subject name is dropped before it reaches a controller (defence in depth next to escaping in the app).
module.exports = function cleanQuery(req, res, next) {
  // Express 5 parses req.query again on every read, so take one copy and pin it on the request.
  const q = Object.assign({}, req.query || {});
  if (q.year !== undefined && !(typeof q.year === 'string' && /^\d{4}-\d{2}$/.test(q.year))) delete q.year;
  if (q.subject !== undefined && !(typeof q.subject === 'string' && /^[\p{L}\p{N} &.,()'\/+-]{1,60}$/u.test(q.subject))) delete q.subject;
  Object.defineProperty(req, 'query', { value: q, writable: true, configurable: true });
  next();
};
