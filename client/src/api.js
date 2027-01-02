// Thin client for the Express JSON API (/api/v1). The same API the phone app uses.
const BASE = "/api/v1";
const KEY = "th_session";

// "Stay logged in" ticked: kept in localStorage (until it expires). Not ticked: kept only for this browser session.
export function loadSession() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY)) || null; } catch { return null; }
}
export function saveSession(s, remember) {
  const keep = remember === undefined ? sessionStorage.getItem(KEY) === null : remember;
  (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s));
  (keep ? sessionStorage : localStorage).removeItem(KEY);
}
export function clearSession() { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); }

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}

const isForm = (b) => (typeof FormData !== "undefined" && b instanceof FormData) || (typeof URLSearchParams !== "undefined" && b instanceof URLSearchParams);

async function request(path, { method = "GET", body } = {}) {
  const session = loadSession();
  const headers = {};
  if (body !== undefined && !isForm(body)) headers["Content-Type"] = "application/json";
  if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  // Staff pages work inside one academic year (chosen in the top bar); the server reads it from this header.
  const year = localStorage.getItem("th_year");
  if (year && path.startsWith("/staff")) headers["x-academic-year"] = year;
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : isForm(body) ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (res.status === 401) { if (session) sessionStorage.setItem("th_notice", "Your session has expired. Please log in again."); clearSession(); localStorage.removeItem("th_year"); window.dispatchEvent(new Event("th-logout")); }
  if (!res.ok || data?.success === false) throw new ApiError((Array.isArray(data?.details) && data.details[0]?.message) || data?.error || data?.message || `Request failed (${res.status})`, res.status, data);
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: "POST", body: body ?? {} }),
  put: (p, body) => request(p, { method: "PUT", body }),
  del: (p) => request(p, { method: "DELETE" }),
};
