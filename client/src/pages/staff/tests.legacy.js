    const CSRF_TOKEN = "<%= typeof csrfToken !== 'undefined' ? csrfToken : '' %>";
    function handleBatchChange(selectEl, subjectSelectId) {
      if (selectEl.id === 'add-batchId') {
        document.querySelectorAll('#add-extra-batches label').forEach(l => {
          const same = l.dataset.batch === selectEl.value;
          l.classList.toggle('hidden', same);
          if (same) l.querySelector('input').checked = false;
        });
      }
      const option = selectEl.options[selectEl.selectedIndex];
      const batchName = option ? option.text : '';
      const subjectDropdown = document.getElementById(subjectSelectId);
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
      }
    }

    function showFormMessage(boxId, message, type) {
      const box = document.getElementById(boxId);
      box.textContent = message;
      box.className = `mt-4 p-3 rounded-lg text-center text-xs font-semibold ${
        type === 'success' 
          ? 'bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20' 
          : 'bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20'
      }`;
      box.classList.remove('hidden');
    }

    function openAddModal() {
      const today = new Date(Date.now() + 19800000).toISOString().split('T')[0];
      document.getElementById('add-test-date').value = today;
      document.getElementById('add-test-modal').classList.add('open');
    }

    function openEditModal(btn) {
      const { id, name, subject, topic, marks, qpUrl, testDate, batchName, batchId, signature } = btn.dataset;
      document.getElementById('edit-test-name').value = name;
      
      const batchSelect = document.getElementById('edit-batchId');
      batchSelect.value = batchId;
      
      const subjectSelect = document.getElementById('edit-subject');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectSelect], batchName);
      }
      subjectSelect.value = subject;
      
      document.getElementById('edit-topic').value = topic;
      document.getElementById('edit-total-marks').value = marks;
      document.getElementById('edit-test-date').value = testDate || '';

      const isHtmlContent = qpUrl === 'HTML_CONTENT';
      const isLink = qpUrl && !qpUrl.includes('cloudinary') && !isHtmlContent;
      document.getElementById('edit-question-paper-link').value = isLink ? qpUrl : '';

      const qpLinkContainer = document.getElementById('edit-current-qp-link');
      if (isHtmlContent) {
        qpLinkContainer.innerHTML = `<span class="flex items-center gap-3"><a href="/teacher/generate_paper?editId=${id}" class="text-[12px] font-mono font-bold text-theme-pt hover:opacity-85 underline">Edit Paper &rarr;</a> <a href="/public/test/${id}/${signature}" target="_blank" class="text-[12px] font-mono font-bold text-brand-green hover:opacity-85 underline">View current QP &rarr;</a></span>`;
      } else if (qpUrl && qpUrl.trim() !== '') {
        const safeQp = String(qpUrl).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        qpLinkContainer.innerHTML = `<a href="${safeQp}" target="_blank" class="text-[12px] font-mono font-bold text-brand-green hover:opacity-85 underline">View current QP &rarr;</a>`;
      } else {
        qpLinkContainer.innerHTML = `<span class="text-[12px] font-mono italic text-theme-fdd">No QP attached</span>`;
      }

      const form = document.getElementById('edit-test-form');
      form.action = `/teacher/edit_test/${id}`;
      document.getElementById('edit-test-modal').classList.add('open');
    }

    function closeModal(id) {
      document.getElementById(id).classList.remove('open');
    }

    function openAiModal() {
      // Pre-fill parameters using main add form
      document.getElementById('ai-subject').value = document.getElementById('add-subject').value || '';
      document.getElementById('ai-topic').value = document.getElementById('add-topic').value || '';
      document.getElementById('ai-marks').value = document.getElementById('add-total-marks').value || '';
      
      document.getElementById('ai-input-step').classList.remove('hidden');
      document.getElementById('ai-editor-step').classList.add('hidden');
      document.getElementById('ai-loading').classList.add('hidden');
      document.getElementById('ai-modal').classList.add('open');
    }

    document.addEventListener("DOMContentLoaded", () => {
      const searchInput = document.getElementById("test-search");
      const classSections = document.querySelectorAll(".class-section");

      // Search functionality
      if (searchInput) {
        searchInput.addEventListener("input", () => {
          const query = searchInput.value.toLowerCase().trim();

          classSections.forEach(section => {
            let visibleCount = 0;
            const rows = section.querySelectorAll(".test-row");
            const msg = section.querySelector(".no-results-msg");
            const tableWrap = section.querySelector(".overflow-x-auto");

            rows.forEach(row => {
              const name = row.querySelector(".search-name").textContent.toLowerCase();
              const sub = row.querySelector(".search-sub").textContent.toLowerCase();
              const topic = row.querySelector(".search-topic").textContent.toLowerCase();

              if (name.includes(query) || sub.includes(query) || topic.includes(query)) {
                row.style.display = "";
                visibleCount++;
              } else {
                row.style.display = "none";
              }
            });

            if (visibleCount === 0) {
              if (tableWrap) tableWrap.classList.add("hidden");
              if (msg) msg.classList.remove("hidden");
            } else {
              if (tableWrap) tableWrap.classList.remove("hidden");
              if (msg) msg.classList.add("hidden");
            }

            const countSpan = section.querySelector(".class-count");
            if (countSpan) countSpan.textContent = visibleCount + (visibleCount === 1 ? ' test' : ' tests');
          });
        });
      }

      // Add Test AJAX submission
      document.getElementById("add-test-form").addEventListener("submit", async function(e) {
        e.preventDefault();
        
        const fileInput = document.getElementById("add-question-paper-file");
        const linkInput = document.getElementById("add-question-paper-link");

        if (fileInput.files.length === 0 && linkInput.value.trim() === "") {
          showFormMessage('add-message-box', 'Please upload a question paper file or provide a link.', 'error');
          return;
        }

        const formData = new FormData(this);
        const msgBox = document.getElementById("add-message-box");
        msgBox.classList.add("hidden");

        try {
          const res = await fetch("/teacher/add_test", {
            method: "POST",
            body: formData,
          });

          const result = await res.json();

          if (result.success) {
            showFormMessage('add-message-box', result.message, 'success');
            this.reset();
            if (result.tests && result.tests.length === 1) {
              // Offer the next step straight away: go and type in the marks for this test.
              const box = document.getElementById('add-message-box');
              const go = document.createElement('button');
              go.type = 'button';
              go.textContent = 'Enter marks now \u2192';
              go.className = 'btn-solid-purple ml-3 px-3 py-1 rounded text-xs font-bold';
              go.onclick = () => { const t = result.tests[0]; const u = '/staff/scores?batch=' + t.batch + '&test=' + t.id; if (window.__go) window.__go(u); else window.location.href = u; };
              box.appendChild(go);
              setTimeout(() => { window.location.reload(); }, 8000);
            } else {
              setTimeout(() => { window.location.reload(); }, 1200);
            }
          } else {
            showFormMessage('add-message-box', result.message, 'error');
          }
        } catch (err) {
          console.error(err);
          showFormMessage('add-message-box', 'Network Error: Failed to submit test', 'error');
        }
      });

      // Bulk select and delete
      (function () {
        const bar = document.getElementById('bulk-bar');
        const countEl = document.getElementById('bulk-count');
        // Only rows currently shown count: a row hidden by the search or batch filter is never selected.
        const rowShown = c => { const tr = c.closest('tr'); return !tr.classList.contains('hidden') && tr.style.display !== 'none'; };
        const chks = () => Array.from(document.querySelectorAll('.bulk-chk')).filter(c => { if (!rowShown(c)) c.checked = false; return rowShown(c); });
        const refresh = () => {
          const n = chks().filter(c => c.checked).length;
          countEl.textContent = n;
          bar.classList.toggle('hidden', n === 0);
          document.querySelectorAll('.bulk-all').forEach(a => {
            const own = Array.from(a.closest('table').querySelectorAll('.bulk-chk'));
            a.checked = own.length > 0 && own.every(c => c.checked);
            a.indeterminate = !a.checked && own.some(c => c.checked);
          });
        };
        document.addEventListener('change', e => {
          if (e.target.classList.contains('bulk-chk')) refresh();
          if (e.target.classList.contains('bulk-all')) {
            // only rows currently visible (search may hide some)
            e.target.closest('table').querySelectorAll('.bulk-chk').forEach(c => {
              if (!c.closest('tr').classList.contains('hidden') && c.closest('tr').style.display !== 'none') c.checked = e.target.checked;
            });
            refresh();
          }
        });
        document.getElementById('bulk-clear').addEventListener('click', () => { chks().forEach(c => c.checked = false); refresh(); });
        const dlg = document.getElementById('bulk-del-dialog');
        document.getElementById('bulk-delete').addEventListener('click', () => {
          const sel = chks().filter(c => c.checked);
          if (!sel.length) return;
          document.getElementById('bulk-del-title').textContent = 'Delete ' + sel.length + ' test' + (sel.length === 1 ? '' : 's') + '?';
          const ul = document.getElementById('bulk-del-list'); ul.innerHTML = '';
          sel.forEach(c => {
            const tr = c.closest('tr');
            const li = document.createElement('li');
            const name = (tr.querySelector('.search-name') || {}).textContent || 'Test';
            const sub = (tr.querySelector('.search-sub') || {}).textContent || '';
            li.textContent = name.trim() + (sub.trim() ? ' (' + sub.trim() + ')' : '');
            ul.appendChild(li);
          });
          dlg.showModal(); document.getElementById('bulk-del-cancel').focus();
        });
        document.getElementById('bulk-del-cancel').addEventListener('click', () => dlg.close());
        document.getElementById('bulk-del-ok').addEventListener('click', async () => {
          const ids = chks().filter(c => c.checked).map(c => c.value);
          if (!ids.length) { dlg.close(); return; }
          const btn = document.getElementById('bulk-del-ok'); btn.disabled = true;
          try {
            const res = await fetch('/teacher/bulk_delete_tests', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-csrf-token': CSRF_TOKEN },
              body: JSON.stringify({ ids })
            });
            const out = await res.json();
            if (!out.success) throw new Error(out.message || 'Failed');
            window.location.reload();
          } catch (err) { dlg.close(); alert('Could not delete: ' + err.message); btn.disabled = false; }
        });
      })();

      // Edit Test AJAX submission
      document.getElementById("edit-test-form").addEventListener("submit", async function(e) {
        e.preventDefault();
        
        const formData = new FormData(this);
        const msgBox = document.getElementById("edit-message-box");
        msgBox.classList.add("hidden");

        try {
          const res = await fetch(this.action, {
            method: "POST",
            body: formData,
          });

          const result = await res.json();

          if (result.success) {
            showFormMessage('edit-message-box', result.message, 'success');
            this.reset();
            setTimeout(() => { window.location.reload(); }, 1200);
          } else {
            showFormMessage('edit-message-box', result.message, 'error');
          }
        } catch (err) {
          console.error(err);
          showFormMessage('edit-message-box', 'Network Error: Failed to update test', 'error');
        }
      });

      // Close modals when clicking backdrop
      ['add-test-modal', 'edit-test-modal'].forEach(id => {
        const overlay = document.getElementById(id);
        if (overlay) {
          overlay.addEventListener('click', function(e) {
            if (e.target === this) closeModal(id);
          });
        }
      });

      // Check query params for action=add to auto-open modal
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('action') === 'add') {
        openAddModal();
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    });


    function filterBatch(cls) {
      document.querySelectorAll('.batch-tab-filter').forEach(btn => {
        const isActive = btn.dataset.class === cls;
        if (isActive) {
          btn.className = 'batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all bg-purple-700 text-white border-purple-700 font-mono';
        } else {
          btn.className = 'batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all text-theme-pt border-theme-bd hover:bg-theme-bgch font-mono';
        }
      });
      document.querySelectorAll('.class-section').forEach(section => {
        section.style.display = (cls === 'All' || section.dataset.class === cls) ? '' : 'none';
      });
    }
  