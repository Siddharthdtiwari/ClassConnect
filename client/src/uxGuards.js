// Small safety nets that apply to the whole logged-in site.
// 1. Bulk pages: warn before leaving with unsaved edits, show "N unsaved", keep Save floating above the content.
// 2. The same save sent twice within a moment (double click) is sent once.
// 3. Scrolling over a number box does not change its value.
// 4. Icon-only buttons and links get a spoken name.

const BULK = /\/(attendance\/bulk|fees\/bulk|scores\/bulk|tests\/bulk|students\/bulk-add)\/?$|\/bulk[_-]/;
const SAVE_SEL = '#save, #save-btn, #save-grid-btn, #save-csv-btn';
let dirty = new Set();
let chip = null;
let floating = null; // the floating Save proxy button

function isBulk() { return BULK.test(location.pathname); }

function paintChip() {
  if (!isBulk() || dirty.size === 0) { if (chip) { chip.remove(); chip = null; } return; }
  if (!chip) {
    chip = document.createElement('div');
    chip.setAttribute('role', 'status');
    chip.style.cssText = 'position:fixed;right:20px;bottom:76px;z-index:61;padding:6px 12px;border-radius:99px;background:#7c3aed;color:#fff;font:600 12px Inter,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)';
    document.body.appendChild(chip);
  }
  chip.textContent = dirty.size + (dirty.size === 1 ? ' unsaved change' : ' unsaved changes');
}

function floatSave() {
  if (!isBulk()) { if (floating) { floating.remove(); floating = null; } document.body.classList.remove('th-has-float-save'); return; }
  const btn = [...document.querySelectorAll(SAVE_SEL)].find((b) => b.offsetParent !== null);
  if (!btn || btn.closest('.bt-savebar, .floating-save-bar')) { document.body.classList.add('th-has-float-save'); return; } // those pages already carry their own bar
  document.body.classList.add('th-has-float-save');
  if (!floating) {
    floating = document.createElement('button');
    floating.type = 'button';
    floating.className = 'th-float-save';
    floating.addEventListener('click', () => { const t = [...document.querySelectorAll(SAVE_SEL)].find((b) => b.offsetParent !== null); if (t) t.click(); });
    document.body.appendChild(floating);
  }
  // Same words and state as the real Save button, which stays where it is.
  floating.textContent = btn.textContent.replace(/[\u2713\u2714]/g, '').trim() || 'Save';
  floating.disabled = btn.disabled;
}

function onEdit(e) {
  if (!e.isTrusted || !isBulk()) return;
  const t = e.target;
  if (!t || !t.closest || !t.closest('td, .bt, table')) return;
  if (!t.__thId) t.__thId = Symbol('c');
  dirty.add(t.__thId);
  paintChip();
}


// ── Every long list table gets search, click-to-sort headers (1, 2, 10 not 1, 10, 2) and a "no results" line ──
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function cellKey(td) {
  const t = (td && td.textContent || '').trim();
  const n = parseFloat(t.replace(/[,\u20B9%\s]|Rs\.?/g, ''));
  if (t && /^[\u20B9Rs.\s\d,.%+-]+$/.test(t) && !isNaN(n)) return { n };
  const d = Date.parse(t);
  if (t && /\d{4}/.test(t) && !isNaN(d)) return { n: d };
  return { s: t };
}
function enhanceTable(table) {
  if (table.__thList || isBulk()) return;
  const body = table.tBodies[0];
  if (!body) return;
  const rows = [...body.rows];
  if (rows.length < 8 || table.querySelector('tbody input:not([type=hidden]), tbody select, tbody textarea')) return;
  if (rows.some((r) => r.cells.length === 1)) return;
  table.__thList = true;
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;align-items:center;gap:10px;margin:0 0 10px';
  const box = document.createElement('input');
  box.type = 'search'; box.placeholder = 'Search this list'; box.setAttribute('aria-label', 'Search this list');
  box.style.cssText = 'flex:1;max-width:340px;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--bd,rgba(124,58,237,.3));background:var(--bgc,#fff);color:inherit;font:500 14px Inter,system-ui,sans-serif';
  const count = document.createElement('span');
  count.style.cssText = 'font:600 12px Inter,system-ui,sans-serif;opacity:.7';
  wrap.appendChild(box); wrap.appendChild(count);
  table.parentNode.insertBefore(wrap, table);
  const none = document.createElement('tr');
  none.innerHTML = '<td colspan="99" style="text-align:center;padding:28px;font-weight:600;opacity:.75"></td>';
  none.style.display = 'none'; body.appendChild(none);
  const apply = () => {
    const q = box.value.trim().toLowerCase(); let shown = 0;
    rows.forEach((r) => { const ok = !q || r.textContent.toLowerCase().includes(q); r.style.display = ok ? '' : 'none'; if (ok) shown++; });
    none.style.display = shown ? 'none' : ''; none.firstChild.textContent = 'No results for "' + box.value.trim() + '"';
    count.textContent = q ? shown + ' of ' + rows.length : rows.length + ' rows';
  };
  box.addEventListener('input', apply); apply();
  const heads = table.tHead ? [...table.tHead.rows[table.tHead.rows.length - 1].cells] : [];
  heads.forEach((th, i) => {
    if (!th.textContent.trim() || th.querySelector('input,button,select')) return;
    th.style.cursor = 'pointer'; th.tabIndex = 0; th.setAttribute('role', 'columnheader'); th.title = 'Sort by ' + th.textContent.trim();
    const sort = () => {
      const dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
      heads.forEach((h) => h.removeAttribute('aria-sort')); th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
      const keyed = rows.map((r) => ({ r, k: cellKey(r.cells[i]) }));
      keyed.sort((a, b) => dir * ((a.k.n !== undefined && b.k.n !== undefined) ? a.k.n - b.k.n : collator.compare(a.k.s !== undefined ? a.k.s : String(a.k.n), b.k.s !== undefined ? b.k.s : String(b.k.n))));
      keyed.forEach((x) => body.insertBefore(x.r, none));
    };
    th.addEventListener('click', sort);
    th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sort(); } });
  });
}


// Card lists (study materials): one search box over every batch section, one sort, and a "no results" line.
// Mark sideways-scrolling boxes that have more to show, so the edge shadow (index.css) can hint at it.
function scrollHints() {
  document.querySelectorAll('.overflow-x-auto, .table-wrap, .table-scroll, [style*="overflow-x"]').forEach((el) => {
    if (el.tagName === 'MAIN' || el.tagName === 'BODY') return;
    if (!el.__hint) { el.__hint = true; el.addEventListener('scroll', () => scrollHints.one(el), { passive: true }); }
    scrollHints.one(el);
  });
}
scrollHints.one = (el) => {
  const more = el.scrollWidth - el.clientWidth > 4;
  el.classList.toggle('th-more-right', more && el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  el.classList.toggle('th-more-left', more && el.scrollLeft > 4);
};

function enhanceCards() {
  const secs = [...document.querySelectorAll('[data-standard-section]')];
  if (!secs.length || document.getElementById('th-card-search')) return;
  const cards = secs.flatMap((sec) => [...sec.querySelectorAll('.grid > .stat-card')].map((el) => ({ el, sec })));
  if (cards.length < 6) return;
  const wrap = document.createElement('div');
  wrap.id = 'th-card-search';
  wrap.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 18px';
  wrap.innerHTML = '<input type="search" placeholder="Search materials" aria-label="Search materials" style="flex:1;min-width:200px;max-width:340px;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--bd,rgba(124,58,237,.3));background:var(--bgc,#fff);color:inherit;font:500 14px Inter,system-ui,sans-serif">'
    + '<select aria-label="Sort materials" style="min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--bd,rgba(124,58,237,.3));background:var(--bgc,#fff);color:inherit;font:600 13px Inter,system-ui,sans-serif"><option value="orig">Original order</option><option value="name">Name A to Z</option><option value="nameD">Name Z to A</option></select>'
    + '<span style="font:600 12px Inter,system-ui,sans-serif;opacity:.7"></span>';
  secs[0].parentNode.insertBefore(wrap, secs[0]);
  const none = document.createElement('p');
  none.style.cssText = 'text-align:center;padding:28px;font-weight:600;opacity:.75;display:none';
  secs[0].parentNode.insertBefore(none, secs[0]);
  const box = wrap.querySelector('input'), sel = wrap.querySelector('select'), cnt = wrap.querySelector('span');
  cards.forEach((c, i) => { c.i = i; c.name = (c.el.querySelector('h4, h3, .font-bold') || c.el).textContent.trim(); });
  const run = () => {
    const q = box.value.trim().toLowerCase(); let shown = 0;
    cards.forEach((c) => { const ok = !q || c.el.textContent.toLowerCase().includes(q); c.el.style.display = ok ? '' : 'none'; if (ok) shown++; });
    secs.forEach((sec) => { sec.style.display = [...sec.querySelectorAll('.grid > .stat-card')].some((e) => e.style.display !== 'none') ? '' : 'none'; });
    none.style.display = shown ? 'none' : ''; none.textContent = 'No results for "' + box.value.trim() + '"';
    cnt.textContent = q ? shown + ' of ' + cards.length : cards.length + ' materials';
  };
  const order = () => {
    secs.forEach((sec) => {
      const grid = sec.querySelector('.grid'); if (!grid) return;
      const mine = cards.filter((c) => c.sec === sec);
      mine.sort((a, b) => sel.value === 'orig' ? a.i - b.i : (sel.value === 'name' ? 1 : -1) * collator.compare(a.name, b.name));
      mine.forEach((c) => grid.appendChild(c.el));
    });
  };
  box.addEventListener('input', run); sel.addEventListener('change', order); run();
}

export function installUxGuards() {
  const css = document.createElement('style');
  css.textContent = `
    .th-float-save{position:fixed;right:20px;bottom:20px;z-index:60;min-height:48px;padding:0 24px;border:0;border-radius:99px;background:#7c3aed;color:#fff;font:700 13px Inter,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.3)}.th-float-save:disabled{opacity:.5;cursor:default}.th-float-save:focus-visible{outline:3px solid #bde045;outline-offset:2px}
    body.th-has-float-save{padding-bottom:110px}
    input[type=number]{-moz-appearance:textfield}
  `;
  document.head.appendChild(css);

  document.addEventListener('input', onEdit, true);
  document.addEventListener('change', onEdit, true);

  // Saving clears the counter; a failed save is caught by the next edit.
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest(SAVE_SEL);
    if (b) { setTimeout(() => { dirty.clear(); paintChip(); }, 400); return; }
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && dirty.size && isBulk() && a.origin === location.origin && a.target !== '_blank' && !a.hasAttribute('download')) {
      if (!window.confirm('You have ' + dirty.size + ' unsaved change' + (dirty.size === 1 ? '' : 's') + '. Leave without saving?')) { e.preventDefault(); e.stopPropagation(); }
      else { dirty.clear(); paintChip(); }
    }
  }, true);
  window.addEventListener('beforeunload', (e) => { if (dirty.size && isBulk()) { e.preventDefault(); e.returnValue = ''; } });

  // A different page: forget the old edits.
  let last = location.pathname;
  setInterval(() => { if (document.hidden) return; if (location.pathname !== last) { last = location.pathname; dirty.clear(); if (floating) { floating.remove(); floating = null; } document.body.classList.remove('th-has-float-save'); paintChip(); } floatSave(); }, 400);

  // Scrolling over a focused number box would change it.
  document.addEventListener('wheel', () => { const a = document.activeElement; if (a && a.tagName === 'INPUT' && a.type === 'number') a.blur(); }, { passive: true });

  // One save per click: identical write requests sent within 1.5 s share one request.
  const realFetch = window.fetch.bind(window);
  const recent = new Map();
  window.fetch = (input, init) => {
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    const body = init && init.body;
    if (method === 'GET' || (body && typeof body !== 'string')) return realFetch(input, init);
    const key = method + ' ' + (typeof input === 'string' ? input : input.url) + ' ' + (body || '');
    const hit = recent.get(key);
    if (hit) return hit.then((r) => r.clone());
    const p = realFetch(input, init);
    recent.set(key, p);
    // Only a duplicate sent while the first is still in flight (a double tap) is merged; once it has answered, the same
    // save sent again a moment later is a real, separate save.
    const clear = () => recent.delete(key);
    p.then(clear, clear);
    return p.then((r) => r.clone());
  };

  // Spoken names for icon-only controls: use their tooltip, or their icon's name.
  const label = () => {
    document.querySelectorAll('button:not([aria-label]), a[href]:not([aria-label])').forEach((el) => {
      if (el.textContent.trim()) return;
      const name = el.getAttribute('title') || (el.querySelector('[title]') && el.querySelector('[title]').getAttribute('title')) || el.getAttribute('data-tip') || '';
      if (name) el.setAttribute('aria-label', name);
    });
  };
  new MutationObserver(() => { clearTimeout(label.t); label.t = setTimeout(label, 300); }).observe(document.body, { childList: true, subtree: true });
  label();
  setInterval(() => { if (document.hidden) return; /* no background work in a hidden tab */ if (!isBulk()) document.querySelectorAll('table').forEach(enhanceTable); enhanceCards(); scrollHints(); }, 800);
}
