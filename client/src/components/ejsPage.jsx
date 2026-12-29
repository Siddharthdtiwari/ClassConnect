import { useEffect } from "react";
import { useLocation, useParams } from "react-router-dom";
import { api } from "../api";
import { ErrorBox, Spinner, useLoad } from "./ui";
import Deactivated from "../pages/student/Deactivated";
import TeacherSidebar from "./TeacherSidebar";

// Staff pages: while the next page loads, keep the sidebar on screen (same layout the pages use) so only the content area changes.
export const StaffShell = ({ children }) => (
  <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
    <TeacherSidebar />
    <main style={{ flex: 1, overflowY: "auto", background: "var(--bg)" }}>{children}</main>
  </div>
);

const Blank = ({ children }) => <div className="min-h-screen" style={{ background: "var(--bg)" }}>{children}</div>;

// Wraps a page ported from EJS: loads the same data the template used to receive (same query string too), then renders it.
export function staffPage(Comp, endpoint) {
  return function StaffPage() {
    const params = useParams();
    const loc = useLocation();
    const path = (typeof endpoint === "function" ? endpoint(params) : endpoint) + loc.search;
    const { loading, data, error, reload } = useLoad(() => api.get(path), [path]);
    if (loading) return <StaffShell><Spinner /></StaffShell>;
    if (error) return <StaffShell><div className="p-8"><ErrorBox error={error} onRetry={reload} /></div></StaffShell>;
    return <Enhanced key={path} Comp={Comp} data={data} reload={reload} />;
  };
}

// Student pages: same idea; a deactivated student gets the "contact the centre" page like on the website.
export function studentPage(Comp, endpoint) {
  return function StudentPage() {
    const params = useParams();
    const loc = useLocation();
    const path = (typeof endpoint === "function" ? endpoint(params) : endpoint) + loc.search;
    const { loading, data, error, reload } = useLoad(() => api.get(path), [path]);
    if (loading) return <Blank><Spinner /></Blank>;
    if (error) return <div className="p-8"><ErrorBox error={error} onRetry={reload} /></div>;
    if (data && data.deactivated) return <Deactivated name={data.studentName} />;
    return <Enhanced key={path} Comp={Comp} data={data} reload={reload} />;
  };
}

// After a page mounts, give it the same shared behaviour the old pages got on load (pinned Actions column, modal accessibility...).
function Enhanced({ Comp, data, reload }) {
  useEffect(() => { const t = setTimeout(() => window.runEnhance && window.runEnhance(), 50); return () => clearTimeout(t); }, [data]);
  return <Comp data={data} reload={reload} />;
}
