import { useEffect, useState } from "react";

// The animated Tuition Hub logo is the loading screen, but only for waits longer than one second:
// a quick page change shows nothing at all, so there is no flash. It builds up once, then stays put.
export function Spinner({ label = "Loading" }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 1000); return () => clearTimeout(t); }, []);
  return (
    <div className="flex items-center justify-center py-12" style={{ minHeight: 280 }} role="status" aria-live="polite">
      {show && <img src="/images/logo-loader-once.png" alt="" width="288" height="234" style={{ maxWidth: "70vw", height: "auto" }} />}
      <span className="sr-only">{label}...</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  // A permission error will not go away by trying again, so only offer that for other failures.
  const denied = error?.status === 403;
  return (
    <div role="alert" className="glass-card rounded-2xl p-6 sm:p-8 max-w-xl mx-auto text-center" style={{ border: "1px solid rgba(220,38,38,.3)" }}>
      <div className="font-unbounded font-bold text-lg mb-2" style={{ color: "var(--rt, #dc2626)" }}>{denied ? "No access" : "Something went wrong"}</div>
      <p className="text-sm text-theme-fd">{error?.message || "Something went wrong."}</p>
      {onRetry && !denied && <button type="button" className="btn-solid-purple mt-5 text-xs font-bold uppercase tracking-wider" style={{ minHeight: 44 }} onClick={onRetry}>Try again</button>}
      {denied && <a href="/staff" className="btn-outline-purple inline-block mt-5 text-xs font-bold uppercase tracking-wider" style={{ minHeight: 44 }}>Back to dashboard</a>}
    </div>
  );
}

export function PageTitle({ title, subtitle }) {
  return (
    <header className="mb-6">
      <h1 className="font-unbounded text-2xl sm:text-3xl font-extrabold leading-tight">{title}</h1>
      {subtitle && <p className="font-mono text-xs uppercase tracking-widest text-theme-fdd mt-2">{subtitle}</p>}
    </header>
  );
}

export function Stat({ label, value, tone }) {
  const color = tone === "good" ? "text-theme-gt" : tone === "bad" ? "text-theme-rt" : "text-theme-pt";
  return (
    <div className="card">
      <div className={`font-unbounded text-2xl sm:text-3xl font-extrabold ${color}`}>{value}</div>
      <div className="font-mono text-[11px] uppercase tracking-widest text-theme-fdd mt-2">{label}</div>
    </div>
  );
}

// Loads data once, with loading and error states, and a reload function.
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loader().then(
      (data) => live && setState({ loading: false, data, error: null }),
      (error) => live && setState({ loading: false, data: null, error })
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const fmtDate = (d, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  d ? new Date(d).toLocaleDateString("en-IN", opts) : "";

export function Field({ label, id, children }) {
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-sm font-semibold mb-1">{label}</label>
      {children}
    </div>
  );
}

// Years in the top bar: kept in localStorage so every staff request carries it.
export const getYear = () => localStorage.getItem("th_year") || "";
export const monthNames = ["May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March", "April"];
export const idOf = (x) => (x && typeof x === "object" ? x._id || x.id : x);
