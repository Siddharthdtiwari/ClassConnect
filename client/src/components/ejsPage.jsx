import { useEffect, useRef } from "react";
import { useLocation, useParams } from "react-router-dom";
import { api } from "../api";
import { ErrorBox, PageSkeleton, useLoad } from "./ui";
import Deactivated from "../pages/student/Deactivated";
import TeacherSidebar from "./TeacherSidebar";
import { limitDatesToYear } from "../utils/academicMonths";

// Staff pages: while the next page loads, keep the sidebar on screen (same layout the pages use) so only the content area changes.
export const StaffShell = ({ children }) => (
  <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
    <TeacherSidebar />
    <main style={{ flex: 1, overflowY: "auto", background: "var(--bg)" }}>{children}</main>
  </div>
);

// After a save the page is refreshed in place: the old page stays on screen with a thin bar at the top, and the scroll position
// (the window and each scrolling column) is put back once the fresh page is drawn.
function useKeepScroll(refreshing, version) {
  const saved = useRef(null);
  if (refreshing && !saved.current) {
    saved.current = { y: window.scrollY, mains: Array.from(document.querySelectorAll("main")).map((m) => m.scrollTop) };
  }
  useEffect(() => {
    const s = saved.current;
    if (!s) return;
    saved.current = null;
    const apply = () => {
      window.scrollTo(0, s.y);
      document.querySelectorAll("main").forEach((m, i) => { if (s.mains[i] != null) m.scrollTop = s.mains[i]; });
    };
    apply();
    const t1 = setTimeout(apply, 120), t2 = setTimeout(apply, 400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [version]);
}
const RefreshBar = () => (
  <div aria-hidden="true" style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 9999, background: "linear-gradient(90deg, transparent, var(--pt, #7c3aed), transparent)", backgroundSize: "40% 100%", backgroundRepeat: "no-repeat", animation: "thRefresh 1s linear infinite" }}>
    <style>{"@keyframes thRefresh { from { background-position: -40% 0 } to { background-position: 140% 0 } }"}</style>
  </div>
);

const Blank = ({ children }) => <div className="min-h-screen" style={{ background: "var(--bg)" }}>{children}</div>;

// Wraps a page ported from EJS: loads the same data the template used to receive (same query string too), then renders it.
export function staffPage(Comp, endpoint) {
  return function StaffPage() {
    const params = useParams();
    const loc = useLocation();
    const path = (typeof endpoint === "function" ? endpoint(params) : endpoint) + loc.search;
    const { loading, refreshing, version, data, error, reload } = useLoad(() => api.get(path), [path]);
    useKeepScroll(refreshing, version);
    if (loading) return <StaffShell><PageSkeleton /></StaffShell>;
    if (error) return <StaffShell><div className="p-8"><ErrorBox error={error} onRetry={reload} /></div></StaffShell>;
    return <>{refreshing ? <RefreshBar /> : null}<Enhanced key={path + ":" + version} Comp={Comp} data={data} reload={reload} /></>;
  };
}

// Student pages: same idea; a deactivated student gets the "contact the centre" page like on the website.
export function studentPage(Comp, endpoint) {
  return function StudentPage() {
    const params = useParams();
    const loc = useLocation();
    const path = (typeof endpoint === "function" ? endpoint(params) : endpoint) + loc.search;
    const { loading, refreshing, version, data, error, reload } = useLoad(() => api.get(path), [path]);
    useKeepScroll(refreshing, version);
    if (loading) return <Blank><PageSkeleton /></Blank>;
    if (error) return <div className="p-8"><ErrorBox error={error} onRetry={reload} /></div>;
    if (data && data.deactivated) return <Deactivated name={data.studentName} />;
    return <>{refreshing ? <RefreshBar /> : null}<Enhanced key={path + ":" + version} Comp={Comp} data={data} reload={reload} /></>;
  };
}

// After a page mounts, give it the same shared behaviour the old pages got on load (pinned Actions column, modal accessibility...).
function Enhanced({ Comp, data, reload }) {
  useEffect(() => {
    const t = setTimeout(() => { window.runEnhance && window.runEnhance(); limitDatesToYear(data && data.viewingYear); }, 50);
    return () => clearTimeout(t);
  }, [data]);
  return <Comp data={data} reload={reload} />;
}
