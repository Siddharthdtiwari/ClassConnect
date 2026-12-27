import { api, loadSession } from "./api";

// A few things are still produced by the website itself (printable sheets, PDFs, downloads). Those need a normal
// login session, so the app asks the API for a one-minute hand-over link (/teacher/sso or /student/sso) first.
// Imported from legacy.js lazily to avoid a cycle: pass the URL mapper in.
let mapsToApi = () => null;
export function setMapper(fn) { mapsToApi = fn; }
// Pages that exist in the app itself: opened with the router, never through the website.
let pageRoute = () => null;
export function setPageRoute(fn) { pageRoute = fn; }
function goInApp(route) { if (window.__navigate) window.__navigate(route); else location.href = route; }

const area = (path) => (path.startsWith("/student/") ? "student" : "staff");
const apiFor = (path) => (area(path) === "student" ? "/student-web/web-link" : "/staff/web-link");

export async function openOnWebsite(path, newTab = true) {
  const inApp = pageRoute(path);
  if (inApp) return goInApp(inApp);
  try {
    const { url } = await api.post(apiFor(path), { next: path });
    if (newTab) window.open(url, "_blank"); else location.href = url;
  } catch (e) { alert(e.message || "Could not open this page."); }
}

// For POST forms the website protects with a CSRF token: create the session, get the token, add it to the form.
async function prepareForm(form) {
  const path = form.getAttribute("action") || "";
  const { url } = await api.post(apiFor(path), { next: "/teacher/dashboard".replace("teacher", area(path) === "student" ? "student" : "teacher") });
  const r = await fetch(url + "&json=1", { credentials: "same-origin" });
  const { csrf } = await r.json();
  let i = form.querySelector('input[name="_csrf"]');
  if (!i) { i = document.createElement("input"); i.type = "hidden"; i.name = "_csrf"; form.appendChild(i); }
  i.value = csrf;
}

export function installWebBridge() {
  window.__web = (path) => (/^\/(teacher|student)\//.test(String(path)) ? openOnWebsite(String(path)) : window.open(path, "_blank"));
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const href = a.getAttribute("href") || "";
    if (/^\/(teacher|student)\/(?!sso)/.test(href) && !href.startsWith("/teacher/login") && !href.startsWith("/student/login")) {
      e.preventDefault();
      const inApp = pageRoute(href);
      if (inApp && a.target !== "_blank") goInApp(inApp); else openOnWebsite(href, a.target === "_blank");
    }
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!f || f.tagName !== "FORM" || f.__prepared || e.defaultPrevented) return;
    const action = f.getAttribute("action") || "";
    if (!/^\/(teacher|student)\//.test(action) || mapsToApi(action) || !loadSession()) return;
    if ((f.getAttribute("method") || "get").toLowerCase() === "get") { e.preventDefault(); openOnWebsite(action + "?" + new URLSearchParams(new FormData(f)).toString(), f.target === "_blank"); return; }
    e.preventDefault();
    prepareForm(f).then(() => { f.__prepared = true; HTMLFormElement.prototype.submit.call(f); }).catch((err) => alert(err.message || "Could not open this page."));
  }, true);
}
