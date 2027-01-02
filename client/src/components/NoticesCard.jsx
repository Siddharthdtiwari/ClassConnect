import { useEffect, useState } from "react";
import { api } from "../api";

// Notices from teachers, shown at the top of the student dashboard. Shows nothing when there are none.
export default function NoticesCard() {
  const [notices, setNotices] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let live = true;
    api.get("/student/notices").then((r) => live && setNotices(r.notices || [])).catch(() => {});
    return () => { live = false; };
  }, []);
  if (!notices.length) return null;
  const when = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <section className="glass-card p-5 sm:p-6 mb-8" aria-labelledby="notices-h">
      <h2 id="notices-h" className="font-unbounded text-lg sm:text-xl font-extrabold mb-4 flex items-center gap-2">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        Notices <span className="font-mono text-xs text-theme-fdd">({notices.length})</span>
      </h2>
      <ul className="space-y-3">
        {notices.map((n) => (
          <li key={n._id} className="rounded-xl border border-theme-b p-4" style={{ background: "var(--bgc)" }}>
            <button type="button" className="w-full text-left" aria-expanded={open === n._id} onClick={() => setOpen(open === n._id ? null : n._id)}>
              <div className="flex items-start justify-between gap-3">
                <span className="font-semibold break-words">{n.title}</span>
                <span className="font-mono text-[12px] uppercase tracking-widest text-theme-fdd whitespace-nowrap">{when(n.createdAt)}</span>
              </div>
              <p className={`text-sm text-theme-fd mt-2 whitespace-pre-line break-words ${open === n._id ? "" : "line-clamp-2"}`}>{n.message}</p>
              <span className="font-mono text-[12px] text-theme-fdd mt-2 block">From {n.createdByName}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
