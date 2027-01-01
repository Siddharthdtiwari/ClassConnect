// The helpers the EJS pages relied on (app.locals in app.js), for pages ported to React.
export const formatDate = (d, o = {}) => (d ? new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...o }) : "");
export const formatTime = (d, o = {}) => (d ? new Date(d).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", ...o }) : "");
export const formatDateTime = (d, o = {}) => (d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o }) : "");
export const safeHref = (v) => { const t = String(v ?? "").trim(); return /^https?:\/\//i.test(t) ? t : "#"; };
export const inr = (n) => Number(n || 0).toLocaleString("en-IN");

export function copyToClipboard(text) {
  const manual = () => window.prompt('Copy this link', text);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => alert('Link copied'), manual);
  }
  manual();
}

// Razorpay's checkout script, loaded the first time someone pays.
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve; s.onerror = () => reject(new Error("Could not load the payment window."));
    document.head.appendChild(s);
  });
}

// "width: 40%; color: red" -> { width: "40%", color: "red" } (for styles the old templates computed on the server).
export function cssObj(text) {
  const o = {};
  String(text || "").split(";").forEach((d) => {
    const i = d.indexOf(":"); if (i < 0) return;
    const k = d.slice(0, i).trim(), v = d.slice(i + 1).trim();
    if (!k) return;
    o[k.startsWith("--") ? k : k.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
  });
  return o;
}

export const safeJson = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

// React drops "!important" in style objects. This applies those declarations through the DOM so the page looks
// the same as the EJS original (used as ref={imp({...})}).
export const imp = (css) => (el) => {
  if (!el) return;
  for (const [k, v] of Object.entries(css)) el.style.setProperty(k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), String(v).replace(/\s*!important\s*$/, ""), "important");
};
