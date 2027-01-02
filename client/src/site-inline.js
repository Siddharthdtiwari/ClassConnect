// The inline helper script every page of the old site carried (shared confirm box, escapeHtml, double-submit guard,
// pinned Actions column, modal accessibility). Copied from views/partials/background.ejs so the pages behave the same.
window.__enhance = [];
window.runEnhance = function () { window.__enhance.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); };

    // Escape text before it is put into innerHTML / template strings. Names, subjects, links
    // and similar come from people other than the viewer (students, other staff).
    window.escapeHtml = function (v) {
      return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[ch];
      });
    };
    // Only http(s) links may become an href; anything else (javascript:, data:) becomes "#".
    window.safeHref = function (v) {
      var t = String(v == null ? '' : v).trim();
      return /^https?:\/\//i.test(t) ? t : '#';
    };

    // Global fetch interceptor for CSRF protection
    // Shared confirmation dialog (replaces the browser's plain confirm box). Returns a Promise<boolean>.
    window.askConfirm = function (message, okLabel) {
      return new Promise(function (resolve) {
        var d = document.createElement('dialog');
        d.setAttribute('aria-label', 'Please confirm');
        d.style.cssText = 'background:var(--bg2);color:var(--fg);border:1px solid var(--bd,rgba(124,58,237,.35));border-radius:1rem;padding:0;max-width:26rem;width:calc(100vw - 2rem);box-shadow:0 20px 60px rgba(0,0,0,.45)';
        var box = document.createElement('div'); box.style.padding = '1.5rem';
        var p = document.createElement('p'); p.style.cssText = 'font-size:.95rem;line-height:1.5;margin:0 0 1.25rem'; p.textContent = message;
        var row = document.createElement('div'); row.style.cssText = 'display:flex;justify-content:flex-end;gap:.75rem';
        var no = document.createElement('button'); no.type = 'button'; no.textContent = 'Cancel';
        no.style.cssText = 'padding:.6rem 1rem;border-radius:.6rem;border:1px solid var(--bd,rgba(124,58,237,.35));font-weight:700;min-height:44px;background:transparent;color:inherit;cursor:pointer';
        var yes = document.createElement('button'); yes.type = 'button'; yes.textContent = okLabel || 'Continue';
        yes.style.cssText = 'padding:.6rem 1rem;border-radius:.6rem;border:0;font-weight:700;min-height:44px;background:#7c3aed;color:#fff;cursor:pointer';
        row.appendChild(no); row.appendChild(yes); box.appendChild(p); box.appendChild(row); d.appendChild(box);
        document.body.appendChild(d);
        var done = function (v) { d.close(); d.remove(); resolve(v); };
        no.onclick = function () { done(false); }; yes.onclick = function () { done(true); };
        d.addEventListener('cancel', function (e) { e.preventDefault(); done(false); });
        d.showModal(); no.focus();
      });
    };
    // <form data-confirm="Question?"> asks before submitting.
    document.addEventListener('submit', function (e) {
      var f = e.target; var q = f && f.getAttribute && f.getAttribute('data-confirm');
      if (!q || f.__confirmed) return;
      e.preventDefault();
      window.askConfirm(q, f.getAttribute('data-confirm-ok') || 'Delete').then(function (ok) {
        if (!ok) return;
        // Undo: hide the row, wait a few seconds, then really delete. Leaving the page meanwhile deletes at once.
        var row = f.closest('tr, li, .stat-card, .card') || null;
        var name = (q.match(/"([^"]+)"/) || [])[1] || (row && row.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)) || 'item';
        if (row) row.style.display = 'none';
        var bar = document.createElement('div');
        bar.setAttribute('role', 'status');
        bar.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100;display:flex;align-items:center;gap:14px;padding:10px 12px 10px 18px;border-radius:99px;background:#17171f;color:#fff;font:600 14px Inter,system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.35)';
        var msg = document.createElement('span'); msg.textContent = 'Deleted "' + name + '"';
        var undo = document.createElement('button'); undo.type = 'button'; undo.textContent = 'Undo';
        undo.style.cssText = 'min-height:36px;padding:0 16px;border:0;border-radius:99px;background:#bde045;color:#111;font:700 13px Inter,system-ui,sans-serif;cursor:pointer';
        bar.appendChild(msg); bar.appendChild(undo); document.body.appendChild(bar);
        var finished = false;
        var watch;
        var commit = function (viaLeave) {
          if (finished) return; finished = true; window.removeEventListener('pagehide', leave); clearInterval(watch); bar.remove();
          // Leaving the page (or moving to another screen inside the app, which removes this form) deletes at once.
          if (viaLeave) { try { (window.__apiFetch || fetch)(f.action, { method: 'POST', body: new URLSearchParams(new FormData(f)), keepalive: true, credentials: 'same-origin' }); } catch (e) {} }
          else { f.__confirmed = true; f.submit(); }
        };
        var leave = function () { commit(true); };
        window.addEventListener('pagehide', leave);
        watch = setInterval(function () { if (!document.contains(f)) commit(true); }, 250);
        var t = setTimeout(function () { commit(false); }, 6000);
        undo.onclick = function () { finished = true; clearTimeout(t); clearInterval(watch); window.removeEventListener('pagehide', leave); bar.remove(); if (row) row.style.display = ''; };
      });
    }, true);
    // Give unlabeled form controls an accessible name from their row and column (big grids have thousands).
    window.__enhance.push(function () {
      document.querySelectorAll('input:not([type=hidden]):not([type=submit]),select,textarea').forEach(function (el) {
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title) return;
        if ((el.id && document.querySelector('label[for="' + el.id + '"]')) || el.closest('label')) return;
        var td = el.closest('td'), parts = [];
        if (td) {
          var tr = td.parentElement, idx = Array.prototype.indexOf.call(tr.children, td);
          var table = td.closest('table'), th = table && table.querySelectorAll('thead th')[idx];
          var first = tr.firstElementChild === td ? null : (tr.querySelector('th,td:not(:has(input)):not(:has(select))') || {}).textContent;
          if (first) parts.push(first.trim().replace(/\s+/g, ' ').slice(0, 40));
          if (th) parts.push(th.textContent.trim().replace(/\s+/g, ' '));
        }
        var name = parts.filter(Boolean).join(' - ') || el.getAttribute('placeholder') || (el.name || '').replace(/[-_]/g, ' ');
        if (name) el.setAttribute('aria-label', name);
      });
    });

    // Shared accessibility helpers for every page.
    window.__enhance.push(function () {
      // 1. Pin the Actions column (see style.css .col-actions).
      document.querySelectorAll('table').forEach(function (t) {
        var heads = t.querySelectorAll('thead th');
        var last = heads[heads.length - 1];
        if (last && /^\s*actions?\s*$/i.test(last.textContent)) {
          t.querySelectorAll('tr').forEach(function (r) { var c = r.lastElementChild; if (c && c.tagName !== 'TH' || c === last) c.classList.add('col-actions'); });
          var body = t.querySelector('tbody');
          if (body) new MutationObserver(function () {
            body.querySelectorAll('tr').forEach(function (r) { if (r.lastElementChild) r.lastElementChild.classList.add('col-actions'); });
          }).observe(body, { childList: true });
        }
      });
      // 2. Old-style modals: dialog role, label, Esc to close, focus in and back out.
      var overlays = document.querySelectorAll('.modal-overlay');
      overlays.forEach(function (o) {
        o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
        var h = o.querySelector('h1,h2,h3'); if (h) o.setAttribute('aria-label', h.textContent.trim());
        var lastFocus = null;
        new MutationObserver(function () {
          if (o.classList.contains('open')) {
            lastFocus = document.activeElement;
            var f = o.querySelector('input:not([type=hidden]),select,textarea,button'); if (f) setTimeout(function () { f.focus(); }, 30);
          } else if (lastFocus && lastFocus.focus) { lastFocus.focus(); lastFocus = null; }
        }).observe(o, { attributes: true, attributeFilter: ['class'] });
      });
      var __b = window.__escBound; window.__escBound = true;
      if (!__b) document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        var open = document.querySelectorAll('.modal-overlay.open');
        if (open.length) { open[open.length - 1].classList.remove('open'); return; }
        var sb = document.getElementById('sb-mobile-close'); var bd = document.getElementById('sb-backdrop');
        if (bd && bd.classList.contains('show') && sb) sb.click();
      });
      // 3. A page needs one main landmark.
      if (!document.querySelector('main,[role=main]')) {
        var best = null, bestLen = 0;
        Array.prototype.forEach.call(document.body.children, function (el) {
          if (/^(NAV|ASIDE|HEADER|FOOTER|SCRIPT|STYLE|DIALOG)$/.test(el.tagName) || el.id === 'global-powered-by' || /sb-|sidebar|floating/.test(el.className + el.id)) return;
          var len = (el.textContent || '').trim().length; if (len > bestLen) { best = el; bestLen = len; }
        });
        if (best) best.setAttribute('role', 'main');
      }
      // 4. The mobile menu button announces whether the drawer is open.
      var hb = document.getElementById('sb-hamburger');
      if (hb) { hb.setAttribute('aria-expanded', 'false'); hb.addEventListener('click', function () { setTimeout(function () { var bd = document.getElementById('sb-backdrop'); hb.setAttribute('aria-expanded', String(!!(bd && bd.classList.contains('show')))); }, 50); }); }
    });

    const originalFetch = window.fetch;
    window.fetch = async function() {
      let [resource, config] = arguments;
      if (config && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(config.method?.toUpperCase())) {
        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        if (token) {
          config.headers = {
            ...config.headers,
            'x-csrf-token': token
          };
        }
      }
      return originalFetch(resource, config);
    };

    // Global double-submit guard: the instant any form is submitted, its submit
    // button(s) are disabled immediately — before the form's own JS handler even
    // runs — so a slow network response can't be mistaken for "nothing happened"
    // and clicked repeatedly, which used to be able to create duplicate records.
    // Capture phase so this runs before a form's own listener calls preventDefault().
    document.addEventListener('submit', function(e) {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const buttons = form.querySelectorAll('button[type="submit"], input[type="submit"]');
      buttons.forEach(function(btn) {
        if (btn.disabled) return; // already mid-submit; nothing new to do
        btn.dataset.dsgOriginal = btn.tagName === 'INPUT' ? btn.value : btn.innerHTML;
        btn.disabled = true;
        btn.style.opacity = '0.6';
        btn.style.cursor = 'not-allowed';
        // Safety net only — if the page navigates away or the form's own code
        // already re-enables/replaces the button, this just never fires on it.
        setTimeout(function() {
          if (!btn.isConnected || !btn.disabled) return;
          btn.disabled = false;
          btn.style.opacity = '';
          btn.style.cursor = '';
          if (btn.dataset.dsgOriginal !== undefined) {
            if (btn.tagName === 'INPUT') btn.value = btn.dataset.dsgOriginal;
            else btn.innerHTML = btn.dataset.dsgOriginal;
          }
        }, 15000);
      });
    }, true);

    // Global copy to clipboard function with toast feedback
    function showCopyToast(msg, isError = false) {
      let toast = document.getElementById('global-copy-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'global-copy-toast';
        toast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;padding:12px 20px;border-radius:12px;font-family:sans-serif;font-size:13px;font-weight:700;box-shadow:0 10px 25px rgba(0,0,0,0.15);transition:all 0.3s ease;transform:translateY(100px);opacity:0;display:flex;align-items:center;gap:8px;';
        document.body.appendChild(toast);
      }
      toast.style.background = isError ? 'rgba(239, 68, 68, 0.95)' : 'rgba(16, 185, 129, 0.95)';
      toast.style.color = '#ffffff';
      toast.innerHTML = (isError ? '✗ ' : '✓ ') + msg;
      toast.style.transform = 'translateY(0)';
      toast.style.opacity = '1';
      setTimeout(() => {
        toast.style.transform = 'translateY(100px)';
        toast.style.opacity = '0';
      }, 3000);
    }

    function copyToClipboard(text, btnElement) {
      if (btnElement && btnElement.innerText) {
        const originalText = btnElement.innerText;
        btnElement.innerText = "✓ Copied!";
        setTimeout(() => { btnElement.innerText = originalText; }, 2000);
      }

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => {
          showCopyToast('Link copied to clipboard!');
        }).catch(err => {
          console.error('Failed to copy: ', err);
          fallbackCopyTextToClipboard(text);
        });
      } else {
        fallbackCopyTextToClipboard(text);
      }
    }

    function fallbackCopyTextToClipboard(text) {
      var textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.top = "0";
      textArea.style.left = "0";
      textArea.style.position = "fixed";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        var successful = document.execCommand('copy');
        if (successful) {
          showCopyToast('Link copied to clipboard!');
        } else {
          showCopyToast('Failed to copy link', true);
        }
      } catch (err) {
        console.error('Fallback copy error', err);
        showCopyToast('Failed to copy link', true);
      }
      document.body.removeChild(textArea);
    }
if (typeof copyToClipboard === 'function') window.copyToClipboard = copyToClipboard;
if (typeof showCopyToast === 'function') window.showCopyToast = showCopyToast;
