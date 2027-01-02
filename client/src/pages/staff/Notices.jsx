import { useMemo, useState } from "react";
import TeacherSidebar from "../../components/TeacherSidebar";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { Spinner, ErrorBox, PageTitle, useLoad, fmtDate } from "../../components/ui";

const DAYS = [[1, "1 day"], [3, "3 days"], [7, "1 week"], [14, "2 weeks"], [30, "1 month"], [60, "2 months"]];
const small = { minHeight: 40, padding: "0 14px", borderRadius: 999, border: "1px solid var(--b)", background: "var(--bgc)", color: "var(--fg)", fontWeight: 600, fontSize: 13, cursor: "pointer" };
const cb = { width: 20, height: 20, accentColor: "var(--p)", flexShrink: 0, cursor: "pointer" };
const chip = (on) => ({ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 18px", borderRadius: 999, cursor: "pointer", fontWeight: 600, fontSize: 14, border: "1px solid " + (on ? "var(--p)" : "var(--b)"), background: on ? "var(--p)" : "var(--bgc)", color: on ? "#fff" : "var(--fg)" });
const box = { width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--b)", background: "var(--bgc)", color: "var(--fg)" };

// Send a notice to all students, some batches, or some students. Students see it on their dashboard.
export default function Notices() {
  const { confirm, toast } = useDialogs();
  const sent = useLoad(() => api.get("/staff/notices"));
  const batchesQ = useLoad(() => api.get("/staff/batches/list"));
  const studentsQ = useLoad(() => api.get("/staff/students"));
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [toAll, setToAll] = useState(true); // "All students" ticked
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [find, setFind] = useState("");
  const [days, setDays] = useState(14);
  const [busy, setBusy] = useState(false);

  const allBatches = (batchesQ.data?.batches || []).filter((b) => b.isActive !== false);
  const allStudents = studentsQ.data?.students || [];
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return allStudents.filter((s) => s.isActive !== false && (!q || `${s.studentName} ${s.studentId}`.toLowerCase().includes(q))).slice(0, 200);
  }, [allStudents, find]);
  // Batches as collapsible groups, each with its students. A search opens the groups that have a match.
  const [openB, setOpenB] = useState([]);
  const groups = useMemo(() => {
    const q = find.trim().toLowerCase();
    const bid = (s) => (s.batch && typeof s.batch === "object" ? s.batch._id : s.batch);
    return allBatches.map((b) => {
      const all = allStudents.filter((s) => s.isActive !== false && bid(s) === b._id);
      const match = q ? all.filter((s) => `${s.studentName} ${s.studentId}`.toLowerCase().includes(q)) : all;
      return { b, all, match };
    }).filter((g) => !q || g.match.length > 0);
  }, [allBatches, allStudents, find]);
  const isOpen = (id) => !!find.trim() || openB.includes(id);
  const toggle = (list, set, id) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  // Ticking a whole batch covers all its students. Unticking one of them leaves the other students of that batch ticked.
  const toggleBatch = (b, all) => {
    if (batches.includes(b._id)) { setBatches(batches.filter((x) => x !== b._id)); return; }
    setBatches([...batches, b._id]);
    setStudents(students.filter((id) => !all.some((s) => s._id === id)));
  };
  const toggleStudent = (s, b, all) => {
    if (batches.includes(b._id)) {
      setBatches(batches.filter((x) => x !== b._id));
      setStudents([...students.filter((id) => !all.some((x) => x._id === id)), ...all.filter((x) => x._id !== s._id).map((x) => x._id)]);
      return;
    }
    const on = students.includes(s._id);
    const next = on ? students.filter((x) => x !== s._id) : [...students, s._id];
    if (!on && all.every((x) => next.includes(x._id))) { setBatches([...batches, b._id]); setStudents(next.filter((id) => !all.some((x) => x._id === id))); }
    else setStudents(next);
  };

  const send = async (e) => {
    e.preventDefault();
    if (busy) return;
    const who = toAll ? "all students" : [batches.length ? `${batches.length} batch${batches.length === 1 ? "" : "es"}` : "", students.length ? `${students.length} student${students.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
    if (!(await confirm(`Send "${title.trim() || "this notice"}" to ${who}?`, "Send", false))) return;
    setBusy(true);
    try {
      const sentRes = await api.post("/staff/notices", { title, message, audienceType: toAll ? "all" : "selected", batches: toAll ? [] : batches, students: toAll ? [] : students, days });
      toast(sentRes && sentRes.recipients > 0 ? `Sent to ${sentRes.recipients} student${sentRes.recipients === 1 ? "" : "s"}. They will see it on their dashboard.` : "Notice sent. Students will see it on their dashboard.");
      setTitle(""); setMessage(""); setBatches([]); setStudents([]); setToAll(true); setFind("");
      sent.reload();
    } catch (err) { toast(err.message || "Could not send the notice.", false); }
    finally { setBusy(false); }
  };

  const remove = async (n) => {
    if (!(await confirm(`Delete the notice "${n.title}"? Students will no longer see it.`, "Delete"))) return;
    try { await api.del(`/staff/notices/${n._id}`); toast("Notice deleted."); sent.reload(); }
    catch (err) { toast(err.message || "Could not delete.", false); }
  };

  return (
    <div className="text-theme-fg" style={{ background: "var(--bg)" }}>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
        <TeacherSidebar />
        <main style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
          <div className="container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
            <PageTitle title="Notices" subtitle="Send a message to students" />

            <form onSubmit={send} className="card mb-8" aria-label="New notice">
              <div className="mb-3">
                <label htmlFor="n-title" className="block text-sm font-semibold mb-1">Title</label>
                <input id="n-title" style={box} value={title} maxLength={100} required onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Holiday on Friday" />
              </div>
              <div className="mb-3">
                <label htmlFor="n-msg" className="block text-sm font-semibold mb-1">Message <span className="font-mono text-xs text-theme-fdd">({message.length}/1000)</span></label>
                <textarea id="n-msg" style={{ ...box, minHeight: 110 }} value={message} maxLength={1000} required onChange={(e) => setMessage(e.target.value)} placeholder="Write the notice students will read" />
              </div>

              <fieldset className="mb-4">
                <legend className="block text-sm font-semibold mb-2">Who should see it?</legend>
                <label className="flex items-center justify-between gap-3 cursor-pointer rounded-xl border border-theme-b px-3" style={{ minHeight: 52, background: "var(--bgc)" }}>
                  <span className="font-semibold">All students</span>
                  <input type="checkbox" style={cb} checked={toAll} onChange={(e) => setToAll(e.target.checked)} />
                </label>

                {!toAll && (
                  <div className="mt-3">
                    <input style={box} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search students by name or ID" aria-label="Search students" />
                    <p className="font-mono text-xs text-theme-fdd mt-2">{batches.length} batch{batches.length === 1 ? "" : "es"} and {students.length} individual student{students.length === 1 ? "" : "s"} ticked</p>
                    <div className="mt-2 rounded-xl border border-theme-b" style={{ background: "var(--bgc)" }}>
                      {(batchesQ.loading || studentsQ.loading) ? <Spinner /> : groups.length === 0 ? <p className="p-3 text-sm text-theme-fdd">{find.trim() ? "No students match." : "No active batches yet."}</p> : groups.map(({ b, all, match }) => {
                        const whole = batches.includes(b._id);
                        const some = !whole && all.some((s) => students.includes(s._id));
                        const open = isOpen(b._id);
                        return (
                          <div key={b._id} className="border-b border-theme-b last:border-b-0">
                            <div className="flex items-center gap-2 px-3" style={{ minHeight: 52 }}>
                              <button type="button" className="flex items-center gap-2 flex-1 text-left" style={{ minHeight: 44 }} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${b.name}`} onClick={() => setOpenB(open && !find.trim() ? openB.filter((x) => x !== b._id) : [...openB, b._id])}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .15s", flexShrink: 0 }} aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                                <span className="font-semibold break-words">{b.name}</span>
                                <span className="font-mono text-xs text-theme-fdd">{all.length} student{all.length === 1 ? "" : "s"}{some ? ` · ${all.filter((s) => students.includes(s._id)).length} ticked` : ""}</span>
                              </button>
                              <input type="checkbox" style={cb} aria-label={`Whole batch ${b.name}`} checked={whole} ref={(el) => { if (el) el.indeterminate = some; }} onChange={() => toggleBatch(b, all)} />
                            </div>
                            {open && (
                              <div style={{ background: "var(--bg2)" }}>
                                {match.length === 0 ? <p className="px-10 py-3 text-sm text-theme-fdd">No students in this batch.</p> : match.map((s) => (
                                  <label key={s._id} className="flex items-center gap-3 pl-10 pr-3 border-t border-theme-b cursor-pointer" style={{ minHeight: 46 }}>
                                    <span className="flex-1 break-words">{s.studentName}</span>
                                    <span className="font-mono text-xs text-theme-fdd">{s.studentId}</span>
                                    <input type="checkbox" style={cb} checked={whole || students.includes(s._id)} onChange={() => toggleStudent(s, b, all)} />
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </fieldset>

              <div className="mb-4">
                <label htmlFor="n-days" className="block text-sm font-semibold mb-1">Keep it visible for</label>
                <select id="n-days" style={{ ...box, maxWidth: 220 }} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  {DAYS.map(([d, l]) => <option key={d} value={d}>{l}</option>)}
                </select>
              </div>
              <button type="submit" className="btn btn-solid" disabled={busy || !title.trim() || !message.trim() || (!toAll && !batches.length && !students.length)}>
                {busy ? "Sending..." : "Send notice"}
              </button>
            </form>

            <h2 className="font-unbounded text-lg font-extrabold mb-3">Sent notices</h2>
            {sent.loading ? <Spinner /> : sent.error ? <ErrorBox error={sent.error} onRetry={sent.reload} /> : (sent.data?.notices || []).length === 0 ? (
              <p className="text-theme-fdd">No notices sent yet.</p>
            ) : (
              <ul className="space-y-3">
                {sent.data.notices.map((n) => (
                  <li key={n._id} className="card" style={{ opacity: n.active ? 1 : 0.6 }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold break-words">{n.title}</div>
                        <p className="text-sm text-theme-fd mt-1 whitespace-pre-line break-words">{n.message}</p>
                        <div className="font-mono text-xs text-theme-fdd mt-2">To: {n.audience} · By {n.createdByName} · {fmtDate(n.createdAt)} · {n.active ? `Visible until ${fmtDate(n.expiresAt)}` : "Expired"}</div>
                      </div>
                      {n.canDelete && <button style={small} onClick={() => remove(n)} aria-label={`Delete notice ${n.title}`}>Delete</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
