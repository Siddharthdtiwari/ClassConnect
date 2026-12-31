    const EXISTING = <%- JSON.stringify(tests.map(t => ({ id: String(t._id), batchId: String(t.batch), testName: t.testName, subject: t.subject, topic: t.topic, totalMarks: t.totalMarks, testDate: new Date(t.testDate).toISOString().slice(0,10), questionPaperLink: /^https?:/.test(t.questionPaper || '') ? t.questionPaper : '', paperIsFile: !!t.questionPaper && !/^https?:/.test(t.questionPaper), scored: scored[String(t._id)] || 0 }))) %>;
    const CAN_DELETE = <%= ['admin','owner'].includes(userRole) %>;
    const BATCHES = <%- JSON.stringify(batches.map(b => ({ id: String(b._id), name: b.name }))) %>;
    const rowsEl = document.getElementById('rows');
    const HEAD = '<thead><tr><th>#</th><th>Test name</th><th>Batch</th><th>Subject</th><th>Topic</th><th style="width:90px">Marks</th><th style="width:150px">Date</th><th>Paper link</th><th>Marks entered</th><th>Delete</th></tr></thead>';
    const allRows = () => [...rowsEl.querySelectorAll('tbody tr')];
    // One section per batch (with that batch's tests only), plus a "New tests" section for rows that are being added.
    const sections = {};
    function sectionFor(key, title) {
      if (sections[key]) return sections[key];
      const sec = document.createElement('section'); sec.className = 'mb-8'; sec.dataset.key = key;
      sec.innerHTML = `<div class="flex items-center gap-3 mb-3"><div style="width:10px;height:24px;border-radius:99px;background:var(--p)"></div><h3 class="text-lg font-bold" style="font-family:'Unbounded',sans-serif;">${esc(title)}</h3><span class="text-xs font-semibold px-2.5 py-1 rounded-full border border-theme-b text-theme-pt" data-sec-count></span></div><div class="grid-wrap"><table class="bt">${HEAD}<tbody></tbody></table></div>`;
      sec.tbody = sec.querySelector('tbody'); sections[key] = sec;
      return sec;
    }
    function layoutSections() {
      rowsEl.innerHTML = '';
      // New tests come first, right under the toolbar, so adding a row never means scrolling to the bottom of a long page.
      rowsEl.appendChild(sectionFor('new', 'New tests'));
      BATCHES.forEach(b => { if (sections[b.id]) rowsEl.appendChild(sections[b.id]); });
    }
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

    function addRow(v = {}) {
      const tr = document.createElement('tr');
      if (v.id) { tr.dataset.id = v.id; tr.dataset.orig = JSON.stringify(pick(v)); }
      const bname = (BATCHES.find(b => b.id === v.batchId) || {}).name || '';
      tr.dataset.batch = bname;
      tr.innerHTML = `
        <td class="text-xs text-theme-fdd idx"></td>
        <td><input data-f="testName" value="${esc(v.testName)}" aria-label="Test name" maxlength="120"></td>
        <td>${v.id ? `<span class="text-sm">${esc(bname)}</span><input type="hidden" data-f="batchId" value="${esc(v.batchId)}">` : `<select data-f="batchId" aria-label="Batch"><option value="">Select</option>${BATCHES.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select>`}</td>
        <td><input data-f="subject" value="${esc(v.subject)}" aria-label="Subject" maxlength="80"></td>
        <td><input data-f="topic" value="${esc(v.topic)}" aria-label="Topic" maxlength="160" placeholder="General"></td>
        <td><input data-f="totalMarks" type="number" min="1" max="1000" value="${esc(v.totalMarks == null ? 100 : v.totalMarks)}" aria-label="Total marks"></td>
        <td><input data-f="testDate" type="date" value="${esc(v.testDate || today)}" aria-label="Test date"></td>
        <td><input data-f="questionPaperLink" type="url" value="${esc(v.questionPaperLink)}" aria-label="Question paper link" placeholder="${v.paperIsFile ? 'Uploaded file (leave blank to keep)' : 'https://'}"></td>
        <td class="text-sm text-theme-fdd">${v.id ? (v.scored ? v.scored + ' students' : '-') : ''}</td>
        <td>${v.id ? (CAN_DELETE ? `<input type="checkbox" data-mark-del aria-label="Delete this test" style="width:20px;height:20px">` : '') : `<button type="button" class="tbtn" data-del aria-label="Remove row">&times;</button>`}</td>`;
      let sec;
      if (v.id) { const b = BATCHES.find(x => x.id === v.batchId); sec = sectionFor(v.batchId, 'Batch: ' + ((b && b.name) || 'Unknown')); }
      else sec = sectionFor('new', 'New tests');
      sec.tbody.appendChild(tr);
      if (!v.id && v.batchId) { const sel = tr.querySelector('select[data-f="batchId"]'); if (sel) sel.value = v.batchId; }
      if (!ready) return tr;
      layoutSections();
      renumber();
      return tr;
    }
    function renumber() {
      let total = 0;
      Object.values(sections).forEach(sec => {
        const trs = [...sec.tbody.children];
        trs.forEach((r, i) => { r.querySelector('.idx').textContent = i + 1; });
        total += trs.length;
        sec.querySelector('[data-sec-count]').textContent = trs.length + (trs.length === 1 ? ' test' : ' tests');
        sec.dataset.empty = trs.length ? '' : '1';
        if (sec.dataset.key === 'new') sec.style.display = trs.length ? '' : 'none';
        else if (!trs.length) sec.style.display = 'none';
      });
      document.getElementById('count').textContent = total + ' row(s)';
    }
    function pick(o) { return { testName: o.testName, subject: o.subject, topic: o.topic, totalMarks: String(o.totalMarks), testDate: o.testDate, questionPaperLink: o.questionPaperLink || '' }; }
    function readRow(tr) {
      const o = {};
      tr.querySelectorAll('[data-f]').forEach(el => { o[el.dataset.f] = el.value.trim(); });
      return o;
    }
    function show(text, ok) {
      const m = document.getElementById('msg');
      m.textContent = text; m.style.display = 'block';
      m.style.borderColor = ok ? 'var(--gt)' : 'var(--rt)';
      m.style.color = ok ? 'var(--gt)' : 'var(--rt)';
    }

    rowsEl.addEventListener('click', e => {
      if (e.target.closest('[data-del]')) { e.target.closest('tr').remove(); renumber(); }
    });
    // "Class Test 4" -> "Class Test 5"
    const nextName = n => { const m = String(n || '').match(/^(.*?)(\d+)\s*$/); return m ? m[1] + (parseInt(m[2], 10) + 1) : n; };
    const newRows = () => (sections.new ? [...sections.new.tbody.children] : []);
    // A new row starts as a copy of the previous new row (same batch, subject, marks, date) with the number counted up.
    const followOn = from => { if (!from) return {}; const b = readRow(from); return { ...b, testName: nextName(b.testName), questionPaperLink: '' }; };
    function focusRow(tr, field) {
      if (!tr) return;
      tr.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const el = tr.querySelector(field ? `[data-f="${field}"]` : '[data-f="testName"]');
      if (el) { el.focus({ preventScroll: true }); if (el.select) el.select(); }
    }
    document.getElementById('add1').onclick = () => { const rs = newRows(); focusRow(addRow(followOn(rs[rs.length - 1]))); };
    document.getElementById('add5').onclick = () => {
      let prev = newRows().slice(-1)[0], first = null;
      for (let i = 0; i < 5; i++) { prev = addRow(followOn(prev)); first = first || prev; }
      focusRow(first);
    };
    document.getElementById('dup').onclick = () => {
      const rs = newRows(), last = rs[rs.length - 1] || allRows().slice(-1)[0];
      focusRow(addRow(last ? { ...readRow(last), questionPaperLink: '' } : {}));
    };
    // Enter moves down to the same box in the next new row (and adds a row if this was the last one), like a spreadsheet.
    rowsEl.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('input[data-f]')) return;
      const tr = e.target.closest('tr'); if (!tr || tr.dataset.id) return;
      e.preventDefault();
      const next = tr.nextElementSibling || addRow(followOn(tr));
      focusRow(next, e.target.dataset.f);
    });
    const panel = document.getElementById('pastePanel');
    document.getElementById('pasteToggle').onclick = e => {
      const open = panel.classList.toggle('hidden') === false;
      e.currentTarget.setAttribute('aria-expanded', String(open));
    };
    document.getElementById('pasteCancel').onclick = () => panel.classList.add('hidden');
    document.getElementById('pasteApply').onclick = () => {
      const lines = document.getElementById('pasteText').value.split(/\r?\n/).filter(l => l.trim());
      let added = 0, unknown = [];
      lines.forEach((line, i) => {
        const c = line.split('\t').map(x => x.trim());
        if (i === 0 && /^test/i.test(c[0]) && /batch/i.test(c[1] || '')) return; // header row
        const b = BATCHES.find(x => x.name.toLowerCase() === (c[1] || '').toLowerCase());
        if (c[1] && !b) unknown.push(c[1]);
        addRow({ testName: c[0], batchId: b ? b.id : '', subject: c[2], topic: c[3], totalMarks: c[4] || 100, testDate: c[5] || today, questionPaperLink: c[6] });
        added++;
      });
      panel.classList.add('hidden');
      show(`${added} row(s) added.` + (unknown.length ? ` Batch not recognised for: ${[...new Set(unknown)].join(', ')}. Pick it in the table.` : ''), !unknown.length);
    };

    async function post(url, body) {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok && data.success !== false, data };
    }
    document.getElementById('save').onclick = async () => {
      const trs = allRows();
      trs.forEach(tr => tr.classList.remove('bad'));
      const toDelete = trs.filter(tr => tr.dataset.id && tr.querySelector('[data-mark-del]')?.checked);
      const edited = trs.filter(tr => tr.dataset.id && !toDelete.includes(tr) && JSON.stringify(pick(readRow(tr))) !== tr.dataset.orig);
      const fresh = trs.filter(tr => !tr.dataset.id && (readRow(tr).testName || readRow(tr).subject));
      const valid = tr => { const t = readRow(tr); return t.testName && t.subject && t.batchId && Number(t.totalMarks) >= 1 && t.testDate; };
      const badRows = [...edited, ...fresh].filter(tr => !valid(tr));
      if (badRows.length) { badRows.forEach(tr => tr.classList.add('bad')); badRows[0].scrollIntoView({ block: 'center' }); show('Some rows are missing name, batch, subject, marks or date (shown in red).', false); return; }
      if (!edited.length && !fresh.length && !toDelete.length) { show('No changes to save.', false); return; }
      if (toDelete.length) {
        const withMarks = toDelete.filter(tr => EXISTING.find(e => e.id === tr.dataset.id)?.scored).length;
        if (!(await askConfirm(`Delete ${toDelete.length} test(s)${withMarks ? `. ${withMarks} of them have marks entered, which will also be deleted` : ''}? This cannot be undone.`, 'Delete tests'))) return;
      }
      const btn = document.getElementById('save'); btn.disabled = true; btn.textContent = 'Saving...';
      const done = [], failed = [];
      try {
        if (edited.length) {
          const r = await post('/teacher/bulk_update_tests', { tests: edited.map(tr => ({ id: tr.dataset.id, ...readRow(tr) })) });
          if (r.ok) { done.push(`${edited.length} updated`); edited.forEach(tr => { tr.dataset.orig = JSON.stringify(pick(readRow(tr))); }); } else failed.push(r.data.message || 'Update failed.');
        }
        if (fresh.length) {
          const r = await post('/teacher/bulk_create_tests', { tests: fresh.map(readRow) });
          if (r.ok) { done.push(`${fresh.length} created`); fresh.forEach(tr => tr.remove()); } else failed.push(r.data.message || 'Create failed.');
        }
        if (toDelete.length) {
          const r = await post('/teacher/bulk_delete_tests', { ids: toDelete.map(tr => tr.dataset.id) });
          if (r.ok) { done.push(`${toDelete.length} deleted`); toDelete.forEach(tr => tr.remove()); } else failed.push(r.data.message || 'Delete failed.');
        }
      } catch (e) { failed.push('Network error.'); }
      renumber();
      show((done.length ? done.join(', ') + '. ' : '') + failed.join(' '), !failed.length);
      if (done.some(d => /created/.test(d))) setTimeout(() => location.reload(), 900);
      btn.disabled = false; btn.textContent = 'Save changes';
    };

    function applyFilter() {
      const q = document.getElementById('filter').value.trim().toLowerCase(), b = document.getElementById('batchFilter').value;
      allRows().forEach(tr => {
        if (!tr.dataset.id) { tr.style.display = ''; return; }
        const t = readRow(tr);
        const hay = (t.testName + ' ' + t.subject + ' ' + tr.dataset.batch).toLowerCase();
        tr.style.display = (!q || hay.includes(q)) && (!b || t.batchId === b) ? '' : 'none';
      });
      Object.values(sections).forEach(sec => {
        if (sec.dataset.key === 'new') return;
        const any = [...sec.tbody.children].some(tr => tr.style.display !== 'none');
        sec.style.display = any ? '' : 'none';
      });
    }
    BATCHES.forEach(b => { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; document.getElementById('batchFilter').appendChild(o); });
    document.getElementById('filter').oninput = applyFilter;
    document.getElementById('batchFilter').onchange = applyFilter;

    let ready = false;
    EXISTING.forEach(v => addRow(v));
    ready = true;
    layoutSections(); renumber();
    addRow();
  