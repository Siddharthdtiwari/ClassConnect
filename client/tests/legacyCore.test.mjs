// Run with: npm --prefix client test   (Node's built-in test runner, no browser needed)
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

globalThis.location = { origin: "http://localhost" };
const { toApi, toRoute, renderScript, adapt } = await import("../src/legacyCore.js");

test("URL mapping: known website URLs go to the API", () => {
  assert.equal(toApi("/teacher/bulk_student_status"), "/staff/students/bulk-status");
  assert.equal(toApi("/student/fee_summary"), "/student-web/fee_summary");
  assert.equal(toApi("/teacher/not_a_real_page_xyz"), null);
});

test("page URLs: known pages map to routes, unknown ones are null in strict mode", () => {
  assert.equal(toRoute("/teacher/manage_students"), "/staff/students");
  assert.equal(toRoute("/student/dashboard", true), "/student");
  assert.equal(toRoute("/student/fee_payment?x=1", true), "/student/fees?x=1");
  // These are server-made documents: they must never be treated as in-app pages.
  assert.equal(toRoute("/student/fee_summary", true), null);
  assert.equal(toRoute("/teacher/print_student_directory", true), null);
  assert.equal(toRoute("/teacher/scores/print", true), null);
});

test("<%= %> is HTML-escaped, <%- %> is raw (reflected XSS regression)", () => {
  const evil = '"; alert(1); //';
  const out = renderScript('const s = "<%= subject %>";', { subject: evil });
  assert.ok(!out.includes('"; alert'), out);
  assert.ok(out.includes("&quot;"), out);
  assert.equal(renderScript("var x = <%- JSON.stringify(v) %>;", { v: { a: 1 } }), 'var x = {"a":1};');
  assert.equal(renderScript("a<%= missing %>b", { missing: undefined }), "ab");
});

test("script rewriting: fetch, location, window.open", () => {
  const out = adapt("fetch('/teacher/x'); location.reload(); window.open(url, '_blank'); window.open('/teacher/scores/print');");
  assert.ok(out.includes("window.__apiFetch('/teacher/x')"));
  assert.ok(out.includes("window.__reload()"));
  assert.ok(out.includes("window.__web(url)"));
  assert.ok(out.includes("window.__web('/teacher/scores/print')"));
});

// Every website URL that an old page script calls with fetch() must be mapped to the API, or the page breaks silently.
test("every fetch() URL used by the page scripts is mapped", () => {
  const root = fileURLToPath(new URL("../src/pages", import.meta.url));
  const files = [];
  (function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".legacy.js")) files.push(p); } })(root);
  assert.ok(files.length > 20);
  const unmapped = [];
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/fetch\(\s*[`'"](\/(?:teacher|student|api)\/[^`'"]*)[`'"]/g)) {
      const url = m[1].replace(/\$\{[^}]*\}/g, "1").split("?")[0].replace(/\/$/, "/1");
      if (!toApi(url)) unmapped.push(f.split(/[\\/]/).slice(-1)[0] + " -> " + m[1]);
    }
  }
  assert.deepEqual(unmapped, []);
});
