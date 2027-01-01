// Same order as the website: batches in class order (Pre-Primary, 1st ... 10th), then students by ID.
const batchOrder = (name?: string) => {
  if (!name) return 999;
  const n = name.toLowerCase();
  if (n.includes('pre') || n.includes('kg')) return 0;
  const m = n.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 100;
};
export const sortStudentsByBatchAndId = (a: any, b: any) => {
  const na = typeof a.batch === 'object' ? a.batch?.name : a.batch;
  const nb = typeof b.batch === 'object' ? b.batch?.name : b.batch;
  return (batchOrder(na) - batchOrder(nb)) ||
    String(a.studentId || '').localeCompare(String(b.studentId || ''), undefined, { numeric: true, sensitivity: 'base' });
};
