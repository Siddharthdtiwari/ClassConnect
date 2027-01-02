import { Link, useNavigate } from "react-router-dom";

// "‹ December 2026 ›": step to the previous or next month of the academic year. Nothing to pick from a list.
// prevTo / nextTo are links (or null at the first / last month of the year). Used on pages that change month by address.
export default function MonthNav({ label, prevTo, nextTo, guard }) {
  const nav = useNavigate();
  // guard: optional async check before leaving the month (e.g. "you have unsaved changes"); return false to stay.
  const go = (e) => { if (!guard) return; e.preventDefault(); const to = e.currentTarget.getAttribute("href"); Promise.resolve(guard()).then((ok) => { if (ok) nav(to); }); };
  const btn = "inline-flex items-center justify-center w-10 h-10 rounded-xl border border-theme-b bg-theme-bgc text-theme-fg font-bold text-lg";
  const off = { opacity: 0.35, pointerEvents: "none" };
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Choose month">
      {prevTo ? <Link to={prevTo} className={btn} aria-label="Previous month" onClick={go}>&lsaquo;</Link> : <span className={btn} style={off} aria-hidden="true">&lsaquo;</span>}
      <div className="min-w-[9.5rem] text-center font-bold text-sm text-theme-fg" aria-live="polite">{label}</div>
      {nextTo ? <Link to={nextTo} className={btn} aria-label="Next month" onClick={go}>&rsaquo;</Link> : <span className={btn} style={off} aria-hidden="true">&rsaquo;</span>}
    </div>
  );
}

// The same control for forms: steps through the months and keeps the chosen month in hidden fields the page script reads.
export function MonthStepper({ months, index, onChange }) {
  const m = months[index];
  const btn = "inline-flex items-center justify-center w-10 h-10 rounded-xl border border-theme-b bg-theme-bgc text-theme-fg font-bold text-lg";
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Choose month">
      <button type="button" className={btn} disabled={index <= 0} style={index <= 0 ? { opacity: 0.35 } : undefined} aria-label="Previous month" onClick={() => onChange(index - 1)}>&lsaquo;</button>
      <div className="min-w-[9.5rem] text-center font-bold text-sm text-theme-fg" aria-live="polite" id="month-label">{m.name} {m.year}</div>
      <button type="button" className={btn} disabled={index >= months.length - 1} style={index >= months.length - 1 ? { opacity: 0.35 } : undefined} aria-label="Next month" onClick={() => onChange(index + 1)}>&rsaquo;</button>
      <input type="hidden" id="month" name="month" value={String(m.month).padStart(2, "0")} data-name={m.name} readOnly />
      <input type="hidden" id="year" name="year" value={m.year} readOnly />
    </div>
  );
}
