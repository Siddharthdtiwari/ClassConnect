    const $ = id => document.getElementById(id);
    const ABSENT = new Set(['ab','a','absent','abs','-','na','n/a']);
    const norm = s => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
    let M = null, batchId = '', COLS = [];
    // A blank mark means the student was absent: show it as AB, and save AB (or an emptied cell) as no mark.
    const isAbs = v => { const n = norm(v); return n === '' || ABSENT.has(n); };
    const styleCell = i => { const a = isAbs(i.value); i.classList.toggle('ab', a); };

    function show(text, ok) {
      const m = $('msg'); m.textContent = text; m.style.display = 'block';
      m.style.borderColor = ok ? 'var(--gt)' : 'var(--rt)'; m.style.color = ok ? 'var(--gt)' : 'var(--rt)';
    }
    const inputs = () => [...document.querySelectorAll('#matrices input.mark')];
    const allRows = () => [...document.querySelectorAll('#matrices tbody tr')];

    $('batch').onchange = async () => {
      batchId = $('batch').value; $('work').classList.add('hidden'); $('msg').style.display = 'none'; $('report').style.display = 'none';
      if (!batchId) return;
      try {
        const res = await fetch('/api/scores/matrix/' + batchId);
        if (!res.ok) throw 0;
        M = await res.json(); render();
      } catch { show('Could not load marks.', false); }
    };

    // Opens on "All batches" (the default choice) without having to pick it first.
    if ($('batch').value) $('batch').onchange();

    // One column per test. In "All batches" mode tests with the same name and subject share a column.
    function buildCols() {
      const all = batchId === 'all', cols = [], idx = {};
      M.tests.forEach(t => {
        const key = all ? norm(t.name + '|' + t.subject) : t.id;
        if (!(key in idx)) { idx[key] = cols.length; cols.push({ key, name: t.name, subject: t.subject, byBatch: {} }); }
        cols[idx[key]].byBatch[t.batch] = t;
      });
      return cols;
    }
    // "All batches" shows one section per batch (its own students and its own tests); a single batch shows one table.
    function groups() {
      if (batchId !== 'all') return [{ batch: batchId, name: '', students: M.students, tests: M.tests }];
      const seen = [], out = [];
      M.students.forEach(st => { if (!seen.includes(st.batch)) { seen.push(st.batch); out.push({ batch: st.batch, name: st.batchName, students: [], tests: M.tests.filter(t => t.batch === st.batch) }); } });
      M.students.forEach(st => out.find(g => g.batch === st.batch).students.push(st));
      return out;
    }
    function buildTable(g) {
      const wrap = document.createElement('div'); wrap.className = 'mb-8'; wrap.dataset.group = g.batch;
      if (g.name) {
        const h = document.createElement('div'); h.className = 'flex items-center gap-3 mb-3';
        h.innerHTML = '<div style="width:10px;height:24px;border-radius:99px;background:var(--p)"></div>';
        const t = document.createElement('h3'); t.className = 'text-lg font-bold'; t.style.fontFamily = "'Unbounded',sans-serif"; t.textContent = 'Batch: ' + g.name;
        const n = document.createElement('span'); n.className = 'text-xs font-semibold px-2.5 py-1 rounded-full border border-theme-b text-theme-pt';
        n.textContent = g.students.length + (g.students.length === 1 ? ' student' : ' students') + ' · ' + g.tests.length + (g.tests.length === 1 ? ' test' : ' tests');
        h.append(t, n); wrap.appendChild(h);
      }
      const box = document.createElement('div'); box.className = 'grid-wrap'; box.style.cssText = 'max-height:65vh;overflow:auto;';
      const table = document.createElement('table'); table.className = 'bt'; box.appendChild(table); wrap.appendChild(box);
      const head = table.createTHead(), body = table.createTBody();
      const hr = head.insertRow();
      const th0 = document.createElement('th'); th0.className = 'sticky'; th0.textContent = 'Student'; hr.appendChild(th0);
      g.tests.forEach(t => {
        const th = document.createElement('th');
        th.textContent = t.name; th.title = `${t.subject} · out of ${t.total}`;
        const sm = document.createElement('div'); sm.style.cssText = 'font-weight:400;opacity:.85'; sm.textContent = `${t.subject} /${t.total}`; th.appendChild(sm);
        hr.appendChild(th);
      });
      if (!g.tests.length) { const th = document.createElement('th'); th.textContent = 'No tests in this batch yet'; hr.appendChild(th); }
      g.students.forEach(st => {
        const tr = body.insertRow(); tr.dataset.id = st.id; tr.dataset.name = (st.name + ' ' + st.id).toLowerCase();
        const c0 = tr.insertCell(); c0.className = 'sticky';
        const nm = document.createElement('div'); nm.style.fontWeight = '600'; nm.textContent = st.name;
        const id = document.createElement('div'); id.className = 'text-xs text-theme-fdd'; id.textContent = st.id;
        tr.dataset.batch = st.batch;
        c0.append(nm, id);
        g.tests.forEach(t => {
          const td = tr.insertCell(); const i = document.createElement('input');
          i.className = 'mark'; i.type = 'text'; i.inputMode = 'decimal';
          i.dataset.test = t.id;
          const v = (M.marks[st.id] || {})[t.id];
          i.value = v == null ? 'AB' : v; i.dataset.orig = i.value; styleCell(i);
          i.setAttribute('aria-label', `${st.name}, ${t.name}`);
          i.oninput = () => mark(i);
          i.onfocus = () => { if (isAbs(i.value)) i.select(); };
          i.onblur = () => { if (i.value.trim() === '') { i.value = 'AB'; mark(i); } };
          i.onpaste = e => onPaste(e, i);
          td.appendChild(i);
        });
      });
      return wrap;
    }
    function render() {
      COLS = buildCols();
      const host = $('matrices'); host.innerHTML = '';
      groups().forEach(g => host.appendChild(buildTable(g)));
      $('q').oninput();
      const sel = $('notifyTest'); sel.innerHTML = '';
      M.tests.forEach(t => { const o = document.createElement('option'); o.value = t.id; const b = batchId === 'all' ? (M.students.find(x => x.batch === t.batch) || {}).batchName : ''; o.textContent = t.name + ' (' + t.subject + (b ? ', ' + b : '') + ')'; sel.appendChild(o); });
      $('work').classList.remove('hidden'); $('template').disabled = false; count();
      if (!M.tests.length) show('This batch has no tests yet. Create some on the Bulk Tests page.', false);
      else if (!M.students.length) show('No students in this batch.', false);
    }
    function mark(i) { i.parentElement.parentElement.classList.remove('x'); styleCell(i); const same = (isAbs(i.value) && isAbs(i.dataset.orig)) || i.value.trim() === i.dataset.orig; i.classList.toggle('chg', !same); i.style.borderColor = i.classList.contains('chg') ? 'var(--p)' : ''; count(); }
    function count() { $('summary').textContent = inputs().filter(i => i.classList.contains('chg')).length + ' cell(s) changed'; }

    $('q').oninput = () => {
      const q = $('q').value.trim().toLowerCase();
      allRows().forEach(tr => { tr.style.display = !q || tr.dataset.name.includes(q) ? '' : 'none'; });
      document.querySelectorAll('#matrices [data-group]').forEach(w => { w.style.display = [...w.querySelectorAll('tbody tr')].some(tr => tr.style.display !== 'none') || !w.querySelector('tbody tr') ? '' : 'none'; });
    };

    // Parse one pasted value; returns {ok, text}.
    function parseVal(raw, total) {
      let v = String(raw).trim().replace(/^"|"$/g, '');
      if (v === '') return { skip: true };
      if (ABSENT.has(norm(v))) return { text: 'AB' };
      if (/^\d+,\d+$/.test(v)) v = v.replace(',', '.');
      if (!/^\d+(\.\d+)?$/.test(v)) return { err: `"${v}" is not a number` };
      if (parseFloat(v) > total) return { err: `${v} is above ${total}` };
      return { text: String(parseFloat(v)) };
    }
    function onPaste(e, start) {
      const text = (e.clipboardData || window.clipboardData).getData('text');
      if (!/[\t\n]/.test(text.trim())) return; // plain single value: let the browser paste normally
      e.preventDefault();
      const rows = [...start.closest('table').querySelectorAll('tbody tr')].filter(r => r.style.display !== 'none');
      const tr0 = start.closest('tr'); const r0 = rows.indexOf(tr0), c0 = [...tr0.querySelectorAll('input')].indexOf(start);
      const grid = text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(l => l.split('\t'));
      let filled = 0; const errs = [];
      grid.forEach((line, dr) => line.forEach((raw, dc) => {
        const row = rows[r0 + dr]; const i = row && row.querySelectorAll('input')[c0 + dc]; if (!i || i.disabled) return;
        const t = M.tests.find(x => x.id === i.dataset.test);
        const p = parseVal(raw, t.total);
        if (p.skip) return;
        if (p.err) { errs.push(`${i.getAttribute('aria-label')}: ${p.err}`); return; }
        i.value = p.text; mark(i); filled++;
      }));
      report(`${filled} cell(s) filled from the pasted block.`, errs);
    }
    function report(head, errs) {
      const r = $('report'); r.style.display = 'block'; r.textContent = ''; r.style.color = errs.length ? 'var(--rt)' : 'var(--gt)';
      const h = document.createElement('div'); h.textContent = head + ' Check the table, then press Save marks.'; r.appendChild(h);
      errs.slice(0, 8).forEach(t => { const d = document.createElement('div'); d.textContent = t; r.appendChild(d); });
      if (errs.length > 8) { const d = document.createElement('div'); d.textContent = `+${errs.length - 8} more`; r.appendChild(d); }
    }

    function splitLine(line) {
      let bare = '', q = false;
      for (const ch of line) { if (ch === '"') q = !q; else if (!q) bare += ch; }
      const d = bare.includes('\t') ? '\t' : (bare.includes(';') ? ';' : ',');
      const out = []; let cur = ''; q = false;
      for (const ch of line) { if (ch === '"') q = !q; else if (ch === d && !q) { out.push(cur); cur = ''; } else cur += ch; }
      out.push(cur); return out.map(c => c.trim());
    }
    // CSV in the same shape as the download: Student ID, Student name, then one column per test (header = test name).
    $('file').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f || !M) return;
      if (f.size > 1024 * 1024) { show('File is too large (max 1 MB).', false); return; }
      const lines = (await f.text()).replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim());
      const head = splitLine(lines.shift() || '');
      const cols = head.map((h, k) => k < 3 ? null : COLS.find(c => norm(c.name + ' (' + c.subject + ')') === norm(h) || norm(c.name) === norm(h)));
      if (!cols.some(Boolean)) { show('No test columns matched. Download the CSV first and fill that file in.', false); return; }
      let filled = 0; const errs = [];
      lines.forEach(line => {
        const c = splitLine(line);
        const bn = norm(c[2]);
        const tr = allRows().find(r => norm(r.dataset.id) === norm(c[0]) && (!bn || bn === norm((M.students.find(x => x.id === r.dataset.id && x.batch === r.dataset.batch) || {}).batchName)));
        if (!tr) { errs.push(`${c[0]}: student not in this batch`); return; }
        cols.forEach((col, k) => {
          if (!col) return;
          const t = col.byBatch[tr.dataset.batch]; if (!t) return;
          const p = parseVal(c[k] || '', t.total); if (p.skip) return;
          if (p.err) { errs.push(`${c[0]} / ${t.name}: ${p.err}`); return; }
          const i = tr.querySelector(`input[data-test="${t.id}"]`); i.value = p.text; mark(i); filled++;
        });
      });
      report(`${filled} cell(s) filled from the file.`, errs);
    };
    $('template').onclick = () => {
      const q = v => `"${String(v).replace(/"/g, '""')}"`;
      const lines = [['Student ID', 'Student name', 'Batch', ...COLS.map(c => `${c.name} (${c.subject})`)].map(q).join(',')];
      allRows().forEach(r => lines.push([q(r.dataset.id), q(r.children[0].firstChild.textContent), q((M.students.find(x => x.id === r.dataset.id && x.batch === r.dataset.batch) || {}).batchName || ''), ...COLS.map(c => { const t = c.byBatch[r.dataset.batch]; const i = t && r.querySelector(`input[data-test="${t.id}"]`); return q(i ? i.value : ''); })].join(',')));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' }));
      a.download = 'marks-' + $('batch').options[$('batch').selectedIndex].text.replace(/[^a-z0-9]+/gi, '-') + '.csv';
      a.click(); URL.revokeObjectURL(a.href);
    };

    $('save').onclick = async () => {
      const changed = inputs().filter(i => i.classList.contains('chg'));
      if (!changed.length) { show('No changes to save.', false); return; }
      // Validate every changed cell first so nothing is half saved.
      const byTest = {}; const bad = [];
      changed.forEach(i => {
        const t = M.tests.find(x => x.id === i.dataset.test), v = i.value.trim();
        const sid = i.closest('tr').dataset.id;
        if (!isAbs(v) && !(/^\d+(\.\d+)?$/.test(v) && parseFloat(v) <= t.total)) { bad.push(`${sid} / ${t.name}: ${v}`); i.style.borderColor = 'var(--rt)'; return; }
        (byTest[t.id] = byTest[t.id] || []).push({ studentId: sid, score: isAbs(v) ? null : Number(v), el: i });
      });
      if (bad.length) { show('Fix these cells first: ' + bad.slice(0, 5).join(', '), false); return; }
      const btn = $('save'); btn.disabled = true; btn.textContent = 'Saving...';
      let ok = 0; const failed = [];
      for (const [testId, rows] of Object.entries(byTest)) {
        try {
          const res = await fetch('/api/scores/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testId, scores: rows.map(({ studentId, score }) => ({ studentId, score })) }) });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) { failed.push(`${M.tests.find(t => t.id === testId).name}: ${data.message || data.error || 'failed'}`); continue; }
          rows.forEach(r => { r.el.dataset.orig = r.el.value.trim(); mark(r.el); }); ok += rows.length;
        } catch { failed.push('Network error'); }
      }
      show(`${ok} mark(s) saved. Students were not emailed.` + (failed.length ? ' Failed: ' + failed.join('; ') : ''), !failed.length);
      btn.disabled = false; btn.textContent = 'Save marks';
    };
    $('notify').onclick = async () => {
      const testId = $('notifyTest').value; if (!testId) return;
      if (inputs().some(i => i.classList.contains('chg')) && !(await askConfirm('You have unsaved changes; they will not be included. Continue?', 'Continue'))) return;
      if (!(await askConfirm('Email "' + $('notifyTest').options[$('notifyTest').selectedIndex].text + '" marks to the students (and parents) now?', 'Send emails'))) return;
      const btn = $('notify'); btn.disabled = true;
      try {
        const res = await fetch('/api/scores/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testId }) });
        const data = await res.json().catch(() => ({}));
        show(data.message || (res.ok ? 'Emails sent.' : 'Could not send emails.'), res.ok);
      } catch { show('Network error.', false); }
      btn.disabled = false;
    };
  