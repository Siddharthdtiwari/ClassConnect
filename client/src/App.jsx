import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import { StaffShell } from "./components/ejsPage";
import NotFound from "./components/NotFound";
import { useAuth } from "./auth";
import { Spinner } from "./components/ui";
import StudentLayout from "./components/StudentLayout";
import StaffLayout from "./components/StaffLayout";
import StudentLogin from "./pages/StudentLogin";
import StaffLogin from "./pages/StaffLogin";

// Each page is its own chunk, so a student only downloads the pages they open.
const S = (name) => lazy(() => import(`./pages/student/${name}.jsx`));
const Dashboard = S("Dashboard"), Fees = S("Fees"), Attendance = S("Attendance"), Scores = S("Scores"),
  Leaderboard = S("Leaderboard"), Timetable = S("Timetable"), Content = S("Content"),
  Syllabus = S("Syllabus"), Profile = S("Profile"), Solutions = S("Solutions"), ViewSolution = S("ViewSolution"), TakeTest = S("TakeTest");

const F = (name) => lazy(() => import(`./pages/staff/${name}.jsx`));
const P = Object.fromEntries(["Dashboard", "Students", "BulkAddStudents", "StudentProfile", "StudentEdit", "Fees", "BulkFees", "Revenue", "FeeDefaulters", "Tests", "BulkTests", "Scores", "BulkMarks", "Attendance", "BulkAttendance", "DetailedAttendance", "AttendanceDefaulters", "Leaderboard", "Timetable", "Syllabus", "Materials", "Batches", "Reports", "Audit", "Finance", "Salaries", "MySalary", "AddTeacher", "EditTeacher", "Solutions", "GeneratePaper", "ViewSolution", "Notices"].map((n) => [n, F(n)]));
const StaffPages = P;

function RequireStaff({ children }) {
  const { session } = useAuth();
  const loc = useLocation();
  if (!session) return <Navigate to="/login/staff" replace state={{ from: loc.pathname + loc.search }} />;
  if (session.role !== "teacher") return <Navigate to="/student" replace state={{ notice: "That page is for staff. You are signed in as a student." }} />;
  // A plain teacher typing the address of an admin or owner page goes back to the dashboard (the server refuses the data anyway).
  const plain = (session.staffRole || "teacher") === "teacher";
  if (plain && /^\/staff\/(fees|batches|reports|finance|salaries|teachers|audit)(\/|$)|^\/staff\/students\/[^/]+\/edit\/?$/.test(loc.pathname)) {
    return <Navigate to="/staff" replace state={{ notice: "That page is for the admin or owner." }} />;
  }
  return children;
}

function RequireStudent({ children }) {
  const { session } = useAuth();
  const loc = useLocation();
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (session.role !== "student") return <Navigate to="/staff" replace state={{ notice: "That page is for students. You are signed in as staff." }} />;
  return children;
}

// Each page used to keep the same browser-tab title. Use the page's own heading once it has loaded.
function useTitle() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    document.title = "Tuition Hub";
    let tries = 0;
    const t = setInterval(() => {
      const h = document.querySelector("h1");
      if (h && h.textContent.trim()) {
        document.title = h.textContent.trim().replace(/\s+/g, " ").slice(0, 70) + " | Tuition Hub"; clearInterval(t);
        // After moving to another page, put keyboard/screen-reader focus on the page heading (nothing is scrolled).
        if (!first.current) { h.setAttribute("tabindex", "-1"); h.style.outline = "none"; h.focus({ preventScroll: true }); }
        first.current = false;
      }
      else if (++tries > 20) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [pathname]);
}

// Small message shown after being sent to the other area of the app (the page you asked for was not yours).
function Notice() {
  const loc = useLocation();
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const m = loc.state?.notice || "";
    setMsg(m);
    if (!m) return;
    const t = setTimeout(() => setMsg(""), 6000);
    return () => clearTimeout(t);
  }, [loc.key]);
  if (!msg) return null;
  return <div role="status" onClick={() => setMsg("")} style={{ position: "fixed", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 9999, maxWidth: "90vw", padding: "10px 16px", borderRadius: 8, background: "#1f2937", color: "#fff", fontSize: 14, boxShadow: "0 4px 16px rgba(0,0,0,.25)", cursor: "pointer" }}>{msg}</div>;
}

export default function App() {
  const { session } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  useTitle();
  // Lets code outside React (the old page scripts, the website hand-over bridge) move around without reloading.
  useEffect(() => { window.__navigate = navigate; return () => { delete window.__navigate; }; }, [navigate]);
  return (
    <ErrorBoundary resetKey={loc.pathname}>
    <Notice />
    <Suspense fallback={loc.pathname.startsWith("/staff") && session?.role === "teacher" ? <StaffShell><Spinner /></StaffShell> : <Spinner />}>
      <Routes>
        <Route path="/" element={<Navigate to={session?.role === "student" ? "/student" : session?.role === "teacher" ? "/staff" : "/login"} replace />} />
        <Route path="/login" element={<StudentLogin />} />
        <Route path="/login/staff" element={<StaffLogin />} />
        <Route path="/student" element={<RequireStudent><StudentLayout /></RequireStudent>}>
          <Route index element={<Dashboard />} />
          <Route path="fees" element={<Fees />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="scores" element={<Scores />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="timetable" element={<Timetable />} />
          <Route path="content" element={<Content />} />
          <Route path="syllabus" element={<Syllabus />} />
          <Route path="profile" element={<Profile />} />
          <Route path="solutions" element={<Solutions />} />
          <Route path="solutions/:id" element={<ViewSolution />} />
          <Route path="take-test" element={<TakeTest />} />
        </Route>
        <Route path="/staff" element={<RequireStaff><StaffLayout /></RequireStaff>}>
          <Route index element={<P.Dashboard />} />
          <Route path="solutions" element={<P.Solutions />} />
          <Route path="solutions/:id" element={<P.ViewSolution />} />
          <Route path="generate-paper" element={<P.GeneratePaper />} />
          <Route path="students" element={<P.Students />} />
          <Route path="students/bulk-add" element={<P.BulkAddStudents />} />
          <Route path="students/new" element={<Navigate to="/staff/students" replace />} />
          <Route path="students/:id" element={<P.StudentProfile />} />
          <Route path="students/:id/edit" element={<P.StudentEdit />} />
          <Route path="fees" element={<P.Fees />} />
          <Route path="fees/bulk" element={<P.BulkFees />} />
          <Route path="fees/revenue" element={<P.Revenue />} />
          <Route path="fees/defaulters" element={<P.FeeDefaulters />} />
          <Route path="tests" element={<P.Tests />} />
          <Route path="tests/bulk" element={<P.BulkTests />} />
          <Route path="scores" element={<P.Scores />} />
          <Route path="scores/bulk" element={<P.BulkMarks />} />
          <Route path="attendance" element={<P.Attendance />} />
          <Route path="attendance/bulk" element={<P.BulkAttendance />} />
          <Route path="attendance/detailed" element={<P.DetailedAttendance />} />
          <Route path="attendance/defaulters/:year/:month" element={<P.AttendanceDefaulters />} />
          <Route path="leaderboard" element={<P.Leaderboard />} />
          <Route path="timetable" element={<P.Timetable />} />
          <Route path="notices" element={<P.Notices />} />
          <Route path="syllabus" element={<P.Syllabus />} />
          <Route path="materials" element={<P.Materials />} />
          <Route path="batches" element={<P.Batches />} />
          <Route path="reports" element={<P.Reports />} />
          <Route path="audit" element={<P.Audit />} />
          <Route path="finance" element={<P.Finance />} />
          <Route path="salaries" element={<P.Salaries />} />
          <Route path="my-salary" element={<P.MySalary />} />
          <Route path="teachers" element={<P.AddTeacher />} />
          <Route path="teachers/:id" element={<P.EditTeacher />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}
