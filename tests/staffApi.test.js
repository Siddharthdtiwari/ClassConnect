// The React staff app talks to /api/v1/staff, which runs the website's own controllers.
// These tests check the adapter only (render -> JSON, redirect -> flash JSON, year, roles, no cookie),
// with the controllers and database replaced by stand-ins.
process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const http = require('node:http');
const express = require('express');

const realLoad = Module._load;
const stand = new Proxy({}, {
  get: (_, name) => (req, res) => {
    if (name === 'renderManageStudents') return res.render('teacher/manage_students', { year: req.viewingYear, role: res.locals.userRole, flashRole: req.session.role, batches: req.viewingBatches });
    if (name === 'processEditBatch') { req.session.success = 'Batch saved'; return res.redirect('/teacher/manage_batches'); }
    if (name === 'processAddBatch') { req.session.error = 'Name taken'; return res.redirect('/teacher/manage_batches'); }
    return res.json({ ok: name });
  },
});
Module._load = function (request, parent, ...rest) {
  if (/controllers\/(teacher\/|leaderboard)/.test(request) || /Controller$/.test(request)) return stand;
  if (/middlewares\/apiAuth$/.test(request)) {
    const pass = (req, res, next) => next();
    const need = (roles) => (req, res, next) => (roles.includes(req.teacher.role) ? next() : res.status(403).json({ error: 'no' }));
    return {
      requireTeacherApiLogin: (req, res, next) => { req.teacher = { _id: 'T1', teacherName: 'Demo', teacherId: 'D1', role: req.headers['x-test-role'] || 'teacher' }; next(); },
      requireAdminOrOwnerApi: need(['admin', 'owner']), requireAdminOnlyApi: need(['admin']),
    };
  }
  if (/middlewares\/batchContext$/.test(request)) return { loadBatches: (req, res, next) => { req.viewingBatches = ['b1']; next(); } };
  if (/utils\/upload$/.test(request)) return { upload: { single: () => (req, res, next) => next() } };
  return realLoad.call(this, request, parent, ...rest);
};
const router = require('../routes/api/staffRoutes');
Module._load = realLoad;

async function call(path, headers = {}, method = 'GET', body) {
  const app = express(); app.use(express.json()); app.use('/api/v1/staff', router);
  const server = http.createServer(app); await new Promise((r) => server.listen(0, r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/staff${path}`, { method, headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie') };
  } finally { server.close(); }
}

test('render becomes JSON and carries the chosen academic year and role', async () => {
  const r = await call('/students', { 'x-academic-year': '2025-26', 'x-test-role': 'admin' });
  assert.equal(r.status, 200);
  assert.equal(r.body.year, '2025-26');
  assert.equal(r.body.role, 'admin');
  assert.deepEqual(r.body.batches, ['b1']);
});

test('a bad year header falls back to the current year instead of reaching a query', async () => {
  const r = await call('/students', { 'x-academic-year': '{"$ne":1}' });
  assert.match(r.body.year, /^\d{4}-\d{2}$/);
});

test('redirects after form posts answer with the flash message', async () => {
  const ok = await call('/batches/abc', { 'x-test-role': 'owner' }, 'POST');
  assert.deepEqual([ok.body.success, ok.body.message], [true, 'Batch saved']);
  const bad = await call('/batches', { 'x-test-role': 'owner' }, 'POST', { name: 'Class 9' });
  const empty = await call('/batches', { 'x-test-role': 'owner' }, 'POST', {});
  assert.equal(empty.status, 400); // a batch needs a name
  assert.deepEqual([bad.body.success, bad.body.message], [false, 'Name taken']);
});

test('admin / owner only routes refuse a plain teacher', async () => {
  assert.equal((await call('/fees/bulk', { 'x-test-role': 'teacher' })).status, 403);
  assert.equal((await call('/fees/bulk', { 'x-test-role': 'owner' })).status, 200);
  assert.equal((await call('/audit', { 'x-test-role': 'owner' })).status, 403);
  assert.equal((await call('/audit', { 'x-test-role': 'admin' })).status, 200);
});

test('no cookie is ever issued by the staff API', async () => {
  const r = await call('/students');
  assert.equal(r.cookie, null);
});
