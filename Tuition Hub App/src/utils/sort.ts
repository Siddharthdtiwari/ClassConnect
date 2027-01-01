// Natural ordering: "Class Test 2" comes before "Class Test 10" (plain A-Z puts 10 before 2).
export type SortMode = 'name' | 'number' | 'newest' | 'oldest' | 'score';

const chunks = (s: string) => String(s ?? '').toLowerCase().match(/\d+|\D+/g) || [];

export function naturalCompare(a: string, b: string): number {
  const x = chunks(a), y = chunks(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const p = x[i], q = y[i];
    const pn = /^\d/.test(p), qn = /^\d/.test(q);
    if (pn && qn) { const d = parseInt(p, 10) - parseInt(q, 10); if (d) return d; }
    else if (p !== q) return p < q ? -1 : 1;
  }
  return x.length - y.length;
}

const firstNumber = (s: string) => { const m = String(s ?? '').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : Number.POSITIVE_INFINITY; };
const time = (d: any) => { const t = new Date(d).getTime(); return Number.isFinite(t) ? t : 0; };

/** Sorts a copy of `items`. `get.name` is the label ("Class Test 4"); `get.date` and `get.score` are optional. */
export function sortItems<T>(items: T[], mode: SortMode, get: { name: (t: T) => string; date?: (t: T) => any; score?: (t: T) => number; tie?: (a: T, b: T) => number }): T[] {
  const out = [...items];
  const byName = (a: T, b: T) => naturalCompare(get.name(a), get.name(b)) || (get.tie ? get.tie(a, b) : 0);
  switch (mode) {
    case 'number': return out.sort((a, b) => (firstNumber(get.name(a)) - firstNumber(get.name(b))) || byName(a, b));
    case 'newest': return out.sort((a, b) => (get.date ? time(get.date(b)) - time(get.date(a)) : 0) || byName(a, b));
    case 'oldest': return out.sort((a, b) => (get.date ? time(get.date(a)) - time(get.date(b)) : 0) || byName(a, b));
    case 'score': return out.sort((a, b) => (get.score ? get.score(b) - get.score(a) : 0) || byName(a, b));
    default: return out.sort(byName);
  }
}

export const SORT_LABELS: Record<SortMode, string> = { name: 'Name', number: 'Number', newest: 'Newest', oldest: 'Oldest', score: 'Top score' };
