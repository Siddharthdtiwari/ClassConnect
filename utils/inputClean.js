// Defence at the source for text that other people's browsers will render (student names,
// test names, links...). These run as Mongoose setters, so every write path -- web forms,
// bulk uploads, the mobile API -- is covered, including update queries and bulkWrite.
// Pages must STILL escape on output (older rows exist); this just stops new markup entering.

const CONTROL = /[\u0000-\u001f\u007f]/g;

// Plain text that never needs angle brackets: names, subjects, topics, descriptions.
const cleanText = (max = 200) => (v) => {
  if (typeof v !== "string") return v;
  return v.replace(CONTROL, " ").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
};

// Like cleanText, but keeps the line breaks (notices, messages). Markup is still stripped, each line has its
// spaces tidied, and a run of blank lines becomes one blank line.
const cleanMultiline = (max = 1000) => (v) => {
  if (typeof v !== "string") return v;
  return v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[<>]/g, "")
    .split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
};

// Phone numbers: keep digits and the usual separators only. (Spaces are kept on purpose:
// the mobile number is the default password and is hashed exactly as typed.)
const cleanMobile = (v) => {
  if (typeof v !== "string") return v;
  return v.replace(/[^0-9A-Za-z +().\-]/g, "").trim().slice(0, 20);
};

// Links must be plain http(s); anything else (javascript:, data:, markup) is dropped.
const cleanUrl = (v) => {
  if (typeof v !== "string") return v;
  const t = v.trim();
  return /^https?:\/\/[^\s<>"'`]{1,2000}$/i.test(t) ? t : "";
};

// A question-paper reference: an http(s) link or the HTML_CONTENT marker.
const cleanPaperRef = (v) => (v === "HTML_CONTENT" ? v : cleanUrl(v));

module.exports = { cleanText, cleanMultiline, cleanMobile, cleanUrl, cleanPaperRef };
