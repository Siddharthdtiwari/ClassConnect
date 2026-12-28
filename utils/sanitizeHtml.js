// Cleans HTML that staff paste in or the AI writes (test papers, solutions) before it is saved or shown.
// Only the tags, attributes and styles listed here survive. Everything else is dropped; the text inside
// a removed tag stays, except for <script> and <style>, whose content is dropped too.
const { FilterXSS } = require("xss");

const TAGS = ["h1", "h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "b", "i", "br", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "code", "pre", "sup", "sub", "span", "div"];

function build({ extraTags = [], attrs = {}, imgHttpsOnly = false, styles }) {
  const whiteList = {};
  for (const t of [...TAGS, ...extraTags]) whiteList[t] = ["style", "class", ...(attrs[t] || [])];
  const options = {
    whiteList,
    stripIgnoreTag: true,                     // unknown tag: remove the tag, keep its text
    stripIgnoreTagBody: ["script", "style", "textarea", "option"],
    allowCommentTag: false,
    css: styles ? { whiteList: styles } : false,   // false = keep style text as is; it is checked below
    onTagAttr(tag, name, value) {
      if (name === "style" && !styles) {
        // allow any layout styling, but never anything that can load or run something
        if (/expression\s*\(|url\s*\(|javascript:|vbscript:|@import|behavior\s*:|-moz-binding/i.test(value)) return "";
        return 'style="' + value.replace(/"/g, "&quot;").replace(/</g, "&lt;") + '"';
      }
      if (tag === "img" && name === "src" && imgHttpsOnly) {
        return /^https:\/\//i.test(value.trim()) ? 'src="' + value.trim().replace(/"/g, "&quot;") + '"' : "";
      }
      return undefined;                       // everything else: default (escaped) handling
    },
  };
  const filter = new FilterXSS(options);
  return (html) => (html == null ? "" : filter.process(String(html)));
}

// Test papers: also an https-only <img> (the AI template adds a logo) and any layout style.
const sanitizeTest = build({ extraTags: ["img"], attrs: { img: ["src", "alt"] }, imgHttpsOnly: true });
// Solutions: only colour, alignment and weight.
const sanitizeSolution = build({ styles: { color: true, "text-align": true, "font-weight": true } });

module.exports = { sanitizeTest, sanitizeSolution };
