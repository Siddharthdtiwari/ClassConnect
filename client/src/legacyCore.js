// Pure helpers behind the old-page scripts (URL mapping, EJS-in-browser compiler). No React, so they can be unit tested.
export const API_RULES = [
  // students
  [/^\/teacher\/bulk_student_status$/, "/staff/students/bulk-status"],
  [/^\/teacher\/bulk_save_students$/, "/staff/students/bulk-save"],
  [/^\/teacher\/add_student$/, "/staff/students"],
  [/^\/teacher\/edit_profile\/([^/]+)$/, "/staff/students/$1/edit"],
  [/^\/teacher\/toggle_active\/([^/]+)$/, "/staff/students/$1/toggle-active"],
  [/^\/teacher\/students?\/([^/]+)\/remark\/draft$/, "/staff/students/$1/remark/draft"],
  [/^\/teacher\/students?\/([^/]+)\/remark$/, "/staff/students/$1/remark"],
  // attendance
  [/^\/teacher\/bulk_save_attendance$/, "/staff/attendance/bulk"],
  [/^\/teacher\/bulk_attendance$/, "/staff/attendance/bulk"],
  [/^\/teacher\/manage_attendance$/, "/staff/attendance"],
  [/^\/teacher\/send_attendance_emails$/, "/staff/attendance/send-emails"],
  // fees
  [/^\/teacher\/add_fees$/, "/staff/fees"],
  [/^\/teacher\/bulk_save$/, "/staff/fees/bulk"],
  [/^\/teacher\/fee_month_na$/, "/staff/fees/month-na"],
  [/^\/teacher\/fee_defaulters\/remind$/, "/staff/fees/defaulters/remind"],
  [/^\/teacher\/manage_fees\/delete\/([^/]+)$/, "/staff/fees/delete/$1"],
  // tests and marks
  [/^\/api\/ai\/generate_paper$/, "/staff/ai/generate-paper"],
  [/^\/teacher\/add_test$/, "/staff/tests"],
  [/^\/teacher\/edit_test\/([^/]+)$/, "/staff/tests/$1"],
  [/^\/teacher\/delete_test\/([^/]+)$/, "/staff/tests/$1/delete"],
  [/^\/teacher\/bulk_create_tests$/, "/staff/tests/bulk-create"],
  [/^\/teacher\/bulk_update_tests$/, "/staff/tests/bulk-update"],
  [/^\/teacher\/bulk_delete_tests$/, "/staff/tests/bulk-delete"],
  [/^\/api\/tests\/([^/]+)$/, "/staff/tests-by-batch/$1"],
  [/^\/api\/scores\/save$/, "/staff/scores/save"],
  [/^\/api\/scores\/notify$/, "/staff/scores/notify"],
  [/^\/api\/scores\/matrix\/([^/]+)$/, "/staff/scores/matrix/$1"],
  [/^\/api\/scores\/consolidated(?:_classwise)?$/, "/staff/scores/consolidated"],
  [/^\/api\/scores\/([^/]+)\/([^/]+)$/, "/staff/scores/$1/$2"],
  // timetable, syllabus, materials
  [/^\/teacher\/timetable\/(bulk|edit\/[^/]+|delete\/[^/]+)$/, "/staff/timetable/$1"],
  [/^\/teacher\/timetable$/, "/staff/timetable/bulk"],
  [/^\/api\/syllabus\/update_count$/, "/staff/syllabus/update-count"],
  [/^\/api\/syllabus\/update$/, "/staff/syllabus/update"],
  [/^\/api\/materials\/repost-single\/([^/]+)$/, "/staff/materials/repost-single/$1"],
  [/^\/api\/materials\/repost-multiple$/, "/staff/materials/repost-multiple"],
  [/^\/api\/materials\/([^/]+)$/, "/staff/materials/$1"],
  [/^\/teacher\/study_material$/, "/staff/materials"],
  // admin
  [/^\/teacher\/finance\/add$/, "/staff/finance"],
  [/^\/teacher\/finance\/delete\/([^/]+)$/, "/staff/finance/delete/$1"],
  [/^\/teacher\/finance$/, "/staff/finance"],
  [/^\/teacher\/add_teacher$/, "/staff/teachers"],
  [/^\/teacher\/edit_teacher\/([^/]+)$/, "/staff/teachers/$1"],
  [/^\/teacher\/add_batch$/, "/staff/batches"],
  [/^\/teacher\/edit_batch\/([^/]+)$/, "/staff/batches/$1"],
  // student portal
  [/^\/student\/edit_profile$/, "/student-web/profile"],
  [/^\/student\//, "/student-web/"],
  [/^\/api\/student\/timetable\/ocr$/, "/student-web/timetable/ocr"],
  [/^\/api\/student-syllabus\/update$/, "/student-web/syllabus/update"],
];
export function toApi(url) {
  const [path, query] = String(url).replace(location.origin, "").split("?");
  for (const [re, to] of API_RULES) if (re.test(path)) return path.replace(re, to) + (query ? "?" + query : "");
  return null;
}


// ---- old website page URL -> React route ---------------------------------------------------------------------------
export const PAGES = {
  dashboard: "/staff", manage_students: "/staff/students", bulk_add_students: "/staff/students/bulk-add", manage_fees: "/staff/fees",
  bulk_fees: "/staff/fees/bulk", revenue_report: "/staff/fees/revenue", fee_defaulters: "/staff/fees/defaulters", manage_tests: "/staff/tests",
  bulk_tests: "/staff/tests/bulk", manage_score: "/staff/scores", bulk_marks: "/staff/scores/bulk", leaderboard: "/staff/leaderboard",
  manage_attendance: "/staff/attendance", bulk_attendance: "/staff/attendance/bulk", detailed_attendance: "/staff/attendance/detailed",
  study_material: "/staff/materials", timetable: "/staff/timetable", syllabus: "/staff/syllabus", manage_batches: "/staff/batches",
  reports: "/staff/reports", "reports/audit": "/staff/audit", finance: "/staff/finance", salaries: "/staff/salaries", "my-salary": "/staff/my-salary",
  add_teacher: "/staff/teachers", solutions: "/staff/solutions", generate_paper: "/staff/generate-paper",
};
export function toRoute(url, strict = false) {
  let u = String(url).replace(location.origin, "");
  if (u.startsWith("/app/")) return u.slice(4);
  let [path, query] = u.split("?"); const q = query ? "?" + query : "";
  if (path.startsWith("/student/")) { const k = path.slice(9); const r = ({ dashboard: "/student", fee_payment: "/student/fees", attendance: "/student/attendance", test_score: "/student/scores", leader_board: "/student/leaderboard", timetable: "/student/timetable", content: "/student/content", syllabus: "/student/syllabus", edit_profile: "/student/profile", solutions: "/student/solutions", take_test: "/student/take-test" })[k]; return r ? r + q : strict ? null : "/student" + q; }
  if (!path.startsWith("/teacher/")) return null;
  const k = path.slice(9);
  let m;
  if ((m = /^view_profile\/(.+)$/.exec(k))) return "/staff/students/" + m[1] + q;
  if ((m = /^edit_profile\/(.+)$/.exec(k))) return "/staff/students/" + m[1] + "/edit" + q;
  if ((m = /^edit_teacher\/(.+)$/.exec(k))) return "/staff/teachers/" + m[1] + q;
  if ((m = /^defaulters\/(\d+)\/(\d+)$/.exec(k))) return "/staff/attendance/defaulters/" + m[1] + "/" + m[2] + q;
  return PAGES[k] ? PAGES[k] + q : null;
}

// ---- compile an old EJS script block (it may print server data into the script) ------------------------------------
export function ejsToJs(src) {
  let code = 'let __o = ""; const __esc = (v) => (v == null ? "" : String(v)).replace(/[&<>"\']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", \'"\': "&quot;", "\'": "&#39;" }[c]));\n', last = 0, m;
  const re = /<%([-=_]?)([\s\S]*?)%>/g;
  while ((m = re.exec(src))) {
    code += "__o += " + JSON.stringify(src.slice(last, m.index)) + ";\n";
    // <%= %> HTML-escapes (as EJS does); only <%- %> prints raw. Raw output of a URL value into script source was an XSS hole.
    if (m[1] === "=") code += "__o += __esc(" + m[2] + ");\n"; else if (m[1] === "-") code += "__o += (" + m[2] + ");\n"; else if (m[1] !== "_") code += m[2] + "\n";
    last = re.lastIndex;
  }
  return code + "__o += " + JSON.stringify(src.slice(last)) + ";\nreturn __o;";
}
const helpers = { baseUrl: (typeof window !== "undefined" ? window.location.origin : ""), safeJson: (v) => JSON.stringify(v).replace(/</g, "\\u003c"), signId: (v) => "", csrfToken: "" };
export function renderScript(src, data) {
  if (!src.includes("<%")) return src;
  const keys = Object.keys(data || {}), hk = Object.keys(helpers);
  // eslint-disable-next-line no-new-func
  return new Function(...keys, ...hk, ejsToJs(src))(...keys.map((k) => data[k]), ...hk.map((k) => helpers[k]));
}

// The old code did `fetch('/teacher/...')`, `location.href = ...` and `location.reload()`; point those at the new app.
export function adapt(code, wrap) {
  if (!wrap) {
    // Top-level const/let would clash if the page is opened twice; as plain script they must be re-runnable.
    const lines = code.split("\n").filter((l) => l.trim());
    const base = Math.min(...lines.map((l) => l.match(/^\s*/)[0].length));
    code = code.split("\n").map((l) => (l.match(/^\s*/)[0].length === base ? l.replace(/^(\s*)(?:const|let) /, "$1var ") : l)).join("\n");
  }
  return code
    .replace(/(?<![\w$.])alert\(/g, "window.__alert(")
    .replace(/\bfetch\(/g, "window.__apiFetch(")
    .replace(/\bwindow\.open\(\s*([A-Za-z_$][\w$]*)\s*,\s*['"]_blank['"]\s*\)/g, "window.__web($1)")
    .replace(/\bwindow\.open\(\s*(['"`]\/(?:teacher|student)\/[^,)]*)(?:,\s*['"]_blank['"])?\)/g, "window.__web($1)")
    .replace(/\b(?:window\.)?location\.reload\(\)/g, "window.__reload()")
    .replace(/\b(?:window\.)?location\.href\s*=\s*(`[^`]*`|"[^"]*"|'[^']*'|[^;\n]+?)\s*(?=[;\n}]|$)/g, "window.__go($1)")
    .replace(/\b(?:window\.)?location\.assign\(([^)]*)\)/g, "window.__go($1)");
}

