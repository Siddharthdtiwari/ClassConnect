// The React app owns the logged-in screens. This file decides, for a GET request:
//   - is the address one of the React app's own screens  -> send the app (index.html)
//   - is it an old website page address                   -> redirect to the matching React screen
// Everything else (downloads, PDFs, sign-in hand-over, public receipts, form posts) still goes to the website routes.
const path = require("path");

const STAFF_PAGES = {
  dashboard: "/staff", manage_students: "/staff/students", bulk_add_students: "/staff/students/bulk-add", manage_fees: "/staff/fees",
  bulk_fees: "/staff/fees/bulk", revenue_report: "/staff/fees/revenue", fee_defaulters: "/staff/fees/defaulters", manage_tests: "/staff/tests",
  bulk_tests: "/staff/tests/bulk", manage_score: "/staff/scores", bulk_marks: "/staff/scores/bulk", leaderboard: "/staff/leaderboard",
  manage_attendance: "/staff/attendance", bulk_attendance: "/staff/attendance/bulk", detailed_attendance: "/staff/attendance/detailed",
  study_material: "/staff/materials", timetable: "/staff/timetable", syllabus: "/staff/syllabus", manage_batches: "/staff/batches",
  reports: "/staff/reports", "reports/audit": "/staff/audit", finance: "/staff/finance", salaries: "/staff/salaries", "my-salary": "/staff/my-salary",
  add_teacher: "/staff/teachers", solutions: "/staff/solutions", generate_paper: "/staff/generate-paper", login: "/login/staff",
};
const STUDENT_PAGES = {
  dashboard: "/student", fee_payment: "/student/fees", test_score: "/student/scores", leader_board: "/student/leaderboard",
  edit_profile: "/student/profile", view_profile: "/student/profile", take_test: "/student/take-test", login: "/login",
};
// Screens the React app serves itself (a few share their address with an old website page of the same content).
const APP_PATH = /^\/(?:login(?:\/staff)?|staff(?:\/.*)?|student(?:\/(?:fees|attendance|scores|leaderboard|timetable|content|syllabus|profile|take-test|solutions(?:\/[^/]+)?))?)\/?$/;

function oldPageTarget(p) {
  let m;
  if ((m = /^\/teacher\/(.+)$/.exec(p))) {
    const k = m[1].replace(/\/$/, "");
    let r;
    if ((r = /^view_profile\/([^/]+)$/.exec(k))) return "/staff/students/" + r[1];
    if ((r = /^edit_profile\/([^/]+)$/.exec(k))) return "/staff/students/" + r[1] + "/edit";
    if ((r = /^edit_teacher\/([^/]+)$/.exec(k))) return "/staff/teachers/" + r[1];
    if ((r = /^defaulters\/(\d+)\/(\d+)$/.exec(k))) return "/staff/attendance/defaulters/" + r[1] + "/" + r[2];
    return Object.prototype.hasOwnProperty.call(STAFF_PAGES, k) ? STAFF_PAGES[k] : null;
  }
  if ((m = /^\/student\/([^/]+)\/?$/.exec(p))) return Object.prototype.hasOwnProperty.call(STUDENT_PAGES, m[1]) ? STUDENT_PAGES[m[1]] : null;
  if (p === "/teacher") return "/staff";
  return null;
}

module.exports = function spaRoutes(clientDist) {
  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const p = req.path;
    if (APP_PATH.test(p)) {
      res.set({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache" });
      return res.sendFile(path.join(clientDist, "index.html"), (err) => {
        if (err) res.status(404).type("text/plain").send("The app has not been built. Run: npm run build:client");
      });
    }
    const to = oldPageTarget(p);
    if (to) {
      const q = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      return res.redirect(302, to + q);
    }
    return next();
  };
};
