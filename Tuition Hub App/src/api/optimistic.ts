// While offline, a queued change is also applied to the answers remembered on the phone, so lists look right straight away
// (a new student appears, a deleted test disappears, a payment lowers the balance). The real data replaces it after syncing.
import { patchAll } from './cache';

const LISTS = ['students', 'tests', 'batches', 'teachers', 'materials', 'timetable'];
const arraysIn = (d: any): any[][] => (Array.isArray(d) ? [d] : d && typeof d === 'object' ? Object.values(d).filter(Array.isArray) as any[][] : []);

function removeById(node: any, id: string): any {
  if (Array.isArray(node)) return node.filter((x) => !(x && typeof x === 'object' && String(x._id) === id)).map((x) => removeById(x, id));
  if (node && typeof node === 'object') { const o: any = {}; for (const k of Object.keys(node)) o[k] = removeById(node[k], id); return o; }
  return node;
}
function mergeById(node: any, id: string, patch: any): any {
  if (Array.isArray(node)) return node.map((x) => mergeById(x, id, patch));
  if (node && typeof node === 'object') {
    const o: any = {}; for (const k of Object.keys(node)) o[k] = mergeById(node[k], id, patch);
    if (String(node._id) === id) Object.assign(o, patch);
    return o;
  }
  return node;
}

export const flatBody = (body: any, form?: [string, any][]) => {
  if (form) { const o: any = {}; form.forEach(([k, v]) => { if (typeof v === 'string') o[k] = v; }); return o; }
  try { return typeof body === 'string' ? JSON.parse(body) : (body || {}); } catch { return {}; }
};

/** Returns a temporary id when a new item was created in the remembered lists. */
export async function applyOptimistic(method: string, url: string, b: any): Promise<string | undefined> {
  const path = url.split('?')[0];
  const m = method.toLowerCase();
  const seg = path.replace(/^\/teacher\//, '').split('/');

  // create: POST /teacher/<list>
  if (m === 'post' && seg.length === 1 && LISTS.includes(seg[0])) {
    const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const item: any = { ...b, _id: tempId, _pending: true, batch: b.batchId || b.batch };
    if (seg[0] === 'tests') { item.testName = b.testName || [b.subject, b.testType].filter(Boolean).join(' '); item.hasPaper = false; }
    if (seg[0] === 'students') { item.isActive = true; }
    await patchAll((u, data) => {
      if (u.split('?')[0] !== `/teacher/${seg[0]}`) return undefined;
      const lists = arraysIn(data);
      if (!lists.length) return undefined;
      if (Array.isArray(data)) return [item, ...data];
      const key = Object.keys(data).find((k) => Array.isArray(data[k]));
      return key ? { ...data, [key]: [item, ...data[key]] } : undefined;
    });
    return tempId;
  }
  // delete: DELETE /teacher/<list>/<id>  or POST .../delete/<id>
  if ((m === 'delete' && seg.length === 2) || (m === 'post' && seg[1] === 'delete' && seg[2])) {
    const id = m === 'delete' ? seg[1] : seg[2];
    await patchAll((_u, data) => removeById(data, id));
    return undefined;
  }
  // edit: PUT /teacher/<list>/<id>
  if ((m === 'put' || m === 'post') && seg.length === 2 && LISTS.includes(seg[0]) && seg[1] !== 'bulk') {
    const { batchId, ...rest } = b || {};
    await patchAll((_u, data) => mergeById(data, seg[1], batchId ? { ...rest, batch: batchId } : rest));
    return undefined;
  }
  // a student's own revision tick
  if (m === 'post' && path === '/student/syllabus/update' && b?.subject) {
    await patchAll((u, data) => {
      if (u.split('?')[0] !== '/student/syllabus' || !Array.isArray(data?.records)) return undefined;
      return { ...data, records: data.records.map((r: any) => r.subject === b.subject ? { ...r, myStatuses: { ...(r.myStatuses || {}), [String(b.chapterNo)]: b.status } } : r) };
    });
    return undefined;
  }
  // lock / unlock a question paper
  if (m === 'post' && seg[0] === 'tests' && seg[2] === 'lock') {
    await patchAll((_u, data) => mergeById(data, seg[1], { paperUnlockAt: b?.unlockAt || null, locked: !!b?.unlockAt, unlocksAt: b?.unlockAt || null }));
    return undefined;
  }
  // activate / deactivate a student
  if (m === 'post' && seg[0] === 'students' && seg[2] === 'toggle-active') {
    await patchAll((_u, data) => { let cur: any; const find = (n: any) => { if (Array.isArray(n)) n.forEach(find); else if (n && typeof n === 'object') { if (String(n._id) === seg[1] && typeof n.isActive === 'boolean') cur = n.isActive; Object.values(n).forEach(find); } }; find(data); return cur === undefined ? undefined : mergeById(data, seg[1], { isActive: !cur }); });
    return undefined;
  }
  // a fee payment lowers the balance in the fee list
  if (m === 'post' && path === '/teacher/fees') {
    const amount = Number(b.amount) || 0;
    await patchAll((u, data) => {
      if (u.split('?')[0] !== '/teacher/fees' || !Array.isArray(data?.report)) return undefined;
      return { ...data, report: data.report.map((r: any) => String(r._id) === String(b.studentId) ? { ...r, totalPaid: (r.totalPaid || 0) + amount, balance: Math.max(0, (r.balance || 0) - amount), records: { ...(r.records || {}), [b.month]: { status: 'Paid', amount, method: b.method, datePaid: b.datePaid } } } : r) };
    });
    return undefined;
  }
  // today's attendance appears in the attendance screen straight away
  if (m === 'post' && path === '/teacher/attendance' && b?.date && Array.isArray(b.records)) {
    await patchAll((u, data) => {
      if (u.split('?')[0] !== '/teacher/attendance' || !data || typeof data !== 'object' || !data.attendance) return undefined;
      const day = { ...(data.attendance[b.date] || {}) };
      b.records.forEach((r: any) => { day[r.studentId] = r.status; });
      return { ...data, attendance: { ...data.attendance, [b.date]: day } };
    });
  }
  return undefined;
}
