import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

// Search box in the staff menu: type a name, student ID or mobile number and go straight to that student.
export default function StudentSearch({ onPick }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const seq = useRef(0);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) { setList(null); return; }
    const mine = ++seq.current;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.get("/staff/students/search?q=" + encodeURIComponent(text));
        if (mine === seq.current) setList(r.students || []);
      } catch { if (mine === seq.current) setList([]); }
      if (mine === seq.current) setBusy(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const pick = (s) => { setQ(""); setList(null); nav("/staff/students/" + s._id); if (onPick) onPick(); };

  return (
    <div className="sb-search" role="search" style={{ position: "relative", padding: "8px 12px" }}>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student..." aria-label="Find a student by name, ID or mobile number"
        onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); setList(null); } if (e.key === "Enter" && list && list[0]) pick(list[0]); }}
        style={{ width: "100%", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--b, rgba(124,58,237,.35))", background: "var(--bgc, transparent)", color: "var(--fg)", fontSize: 13 }} />
      {list ? (
        <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 4, borderRadius: 10, border: "1px solid var(--b, rgba(124,58,237,.35))", background: "var(--bg2, #fff)", maxHeight: 280, overflowY: "auto" }}>
          {list.length === 0 ? <li style={{ padding: 8, fontSize: 12, color: "var(--fdd)" }}>{busy ? "Searching..." : "No student found."}</li> : list.map((s) => (
            <li key={s._id}>
              <button type="button" onClick={() => pick(s)} style={{ width: "100%", textAlign: "left", padding: "8px 10px", background: "transparent", border: 0, color: "var(--fg)", cursor: "pointer", borderRadius: 8, opacity: s.isActive ? 1 : 0.6 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{s.studentName}{s.isActive ? "" : " (left)"}</div>
                <div style={{ fontSize: 12, color: "var(--fdd)" }}>{s.studentId} · {s.batch} · {s.academicYear}</div>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
