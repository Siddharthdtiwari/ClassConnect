import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loadSession } from "./api";
import { api } from "./api";
import { useDialogs } from "./components/dialogs";
import { setMapper } from "./webBridge";

// Some pages were written for the old site as a block of inline script that drives the page (modals, dynamic rows, grids).
// To keep them behaving exactly the same, that script is run as-is next to the ported markup. Two things are translated:
//  * the old server URLs it calls (/teacher/..., /api/...) become calls to the JSON API, with the login token attached;
//  * page links (location.href = '/teacher/...') become moves inside the React app.

// ---- old website URL -> JSON API URL -------------------------------------------------------------------------------
import { toApi, toRoute, renderScript, adapt } from "./legacyCore";
export { toRoute };

setMapper((u) => toApi(u));

const BASE = "/api/v1";
async function apiFetch(url, opts = {}) {
  const target = typeof url === "string" ? toApi(url) : null;
  if (!target) return fetch(url, opts);
  const s = loadSession();
  const headers = Object.assign({}, opts.headers || {});
  if (s?.token) headers.Authorization = "Bearer " + s.token;
  const year = localStorage.getItem("th_year");
  if (year && target.startsWith("/staff")) headers["x-academic-year"] = year;
  delete headers["x-csrf-token"];
  return fetch(BASE + target, Object.assign({}, opts, { headers }));
}

// ---- tidy-up after old page scripts ------------------------------------------------------------------------------
// The old scripts add listeners to `document` and `window` and start timers, and never remove them (the old site reloaded
// the whole page). In the app the same page is opened again and again, so each visit would pile up another set and
// handlers would fire several times. Anything added by a page script (recognised by its script name in the call stack)
// is remembered and removed when that page closes.
const tracked = [];
let pageSeq = 0;
const pageOfCall = () => { const m = /legacy-page-(\d+)\.js/.exec(new Error().stack || ""); return m ? Number(m[1]) : 0; };
if (!window.__legacyTracker) {
  window.__legacyTracker = true;
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (this === document || this === window) { const pid = pageOfCall(); if (pid) tracked.push({ pid, kind: "event", target: this, type, fn, opts }); }
    return add.call(this, type, fn, opts);
  };
  const setI = window.setInterval;
  window.setInterval = function (fn, ms, ...rest) {
    const id = setI.call(window, fn, ms, ...rest);
    const pid = pageOfCall(); if (pid) tracked.push({ pid, kind: "timer", id });
    return id;
  };
}
function untrack(pid) {
  for (let i = tracked.length - 1; i >= 0; i--) {
    const t = tracked[i]; if (t.pid !== pid) continue;
    if (t.kind === "event") t.target.removeEventListener(t.type, t.fn, t.opts); else clearInterval(t.id);
    tracked.splice(i, 1);
  }
}

const loaded = {};
// Chart.js ships inside the app (a fixed version, no third-party download); other libraries still load from their address.
const loadLib = (src) => /chart\.js/.test(src)
  ? (loaded[src] || (loaded[src] = import("chart.js/auto").then((m) => { window.Chart = m.default; }).catch((e) => { delete loaded[src]; throw e; })))
  : loadLibScript(src);
const loadLibScript = (src) => loaded[src] || (loaded[src] = new Promise((res, rej) => { const t = document.createElement("script"); t.src = src; t.onload = res; t.onerror = () => { delete loaded[src]; rej(new Error("Could not load " + src)); }; document.head.appendChild(t); }));

export function useLegacyPage({ script, globals = {}, data = {}, reload, libs = [], wrap = false }) {
  const { toast } = useDialogs();
  const nav = useNavigate();
  useEffect(() => {
    const pid = ++pageSeq;
    Object.assign(window, globals);
    // old scripts called alert(); show those messages in the app's own toast instead of a browser pop-up
    window.__alert = (m) => toast(String(m), !/error|fail|could not|invalid|cannot|unable|wrong|required|please/i.test(String(m)));
    window.__apiFetch = apiFetch;
    window.__reload = () => reload && reload();
    window.__go = (u) => {
      u = String(u);
      if (u.startsWith("?")) return nav(location.pathname.replace(/^\/app/, "") + u);
      const r = toRoute(u);
      if (r) nav(r); else if (/^\/(teacher|student)\//.test(u)) window.__web(u); else location.href = u;
    };
    let el = null, dead = false;
    if (script) {
      let code;
      try { code = adapt(renderScript(script, data), wrap); } catch (e) { console.error("page script", e); code = ""; }
      // The old pages waited for DOMContentLoaded; the page is already there, so run that code straight away.
      code = code.replace(/document\.addEventListener\(\s*["']DOMContentLoaded["']\s*,/g, "(function (f) { f(); })(");
      if (wrap) code = "(function () {\n" + code + "\n})();";
      Promise.all(libs.map(loadLib)).then(() => {
        if (dead) return;
        el = document.createElement("script"); el.text = code + "\n//# sourceURL=legacy-page-" + pid + ".js"; document.body.appendChild(el);
      }).catch(() => { if (!dead) toast("Part of this page could not load (a library did not download). Check your connection and reload.", false); });
    }

    async function post(form) {
      const action = form.getAttribute("action") || "";
      const target = toApi(action);
      if (!target) return false;
      const hasFile = Array.from(form.querySelectorAll("input[type=file]")).some((f) => f.files && f.files.length);
      const fd = new FormData(form);
      fd.delete("_csrf");
      // A file input nobody used still submits an empty File; send nothing for it (it would arrive as "[object File]").
      for (const [k, v] of Array.from(fd.entries())) if (v instanceof File && !v.size && !v.name) fd.delete(k);
      const body = hasFile ? fd : new URLSearchParams(fd);
      try {
        const r = await api.post(target, body);
        toast(r.message || "Saved", true);
        if (r.redirect && !/\?/.test(r.redirect) && toRoute(r.redirect) && toRoute(r.redirect) !== location.pathname.replace(/^\/app/, "")) nav(toRoute(r.redirect)); else reload && reload();
      } catch (err) { toast(err.message, false); }
      return true;
    }
    // A GET form (a month / year / batch filter) goes to its page with the choices in the address; it never saves anything.
    const goGet = (f) => {
      const action = f.getAttribute("action") || "";
      const r = toRoute(action || location.pathname);
      if (!r && action) return false;
      const q = new URLSearchParams(new FormData(f)).toString();
      nav((r || location.pathname.replace(/^\/app/, "")) + (q ? "?" + q : ""));
      return true;
    };
    const isGet = (f) => (f.getAttribute("method") || "get").toLowerCase() === "get";
    const onSubmit = (e) => {
      const f = e.target;
      if (e.defaultPrevented || !f || f.tagName !== "FORM") return;
      const action = f.getAttribute("action") || "";
      if (isGet(f)) { if (goGet(f)) e.preventDefault(); return; }
      if (!toApi(action)) return;
      e.preventDefault(); post(f);
    };
    document.addEventListener("submit", onSubmit);
    // The shared confirm box calls form.submit() once confirmed; send that through the API too.
    const orig = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () { if (isGet(this) && goGet(this)) return; if (!toApi(this.getAttribute("action") || "")) return orig.call(this); post(this); };
    return () => { dead = true; untrack(pid); document.removeEventListener("submit", onSubmit); HTMLFormElement.prototype.submit = orig; if (el) el.remove(); };
  }, []);
}
