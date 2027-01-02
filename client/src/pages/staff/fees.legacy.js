    document.addEventListener("DOMContentLoaded", () => {
      const searchInput = document.getElementById("student-search");
      const classSections = document.querySelectorAll(".class-section");


      // Set default datePaid to today
      const today = new Date(Date.now() + 19800000).toISOString().split('T')[0];
      document.getElementById('date-paid').value = today;

      // "Unpaid only": hides everyone who has nothing left to pay.
      const unpaidBtn = document.getElementById("unpaid-toggle");
      let onlyUnpaid = false;
      const countEl = document.getElementById("unpaid-count");
      if (countEl) countEl.textContent = "(" + document.querySelectorAll(".student-row.has-balance").length + ")";
      if (unpaidBtn) unpaidBtn.addEventListener("click", () => {
        onlyUnpaid = !onlyUnpaid;
        unpaidBtn.setAttribute("aria-pressed", String(onlyUnpaid));
        unpaidBtn.style.background = onlyUnpaid ? "var(--pm, rgba(124,58,237,.2))" : "";
        searchInput.dispatchEvent(new Event("input"));
      });

      // Live search filter
      searchInput.addEventListener("input", () => {
        const query = searchInput.value.toLowerCase().trim();

        classSections.forEach(section => {
          let visibleCount = 0;
          const rows = section.querySelectorAll(".student-row");
          const msg = section.querySelector(".no-results-msg");
          const tableWrap = section.querySelector(".grid-container");

          rows.forEach(row => {
            const name = row.querySelector(".search-name").textContent.toLowerCase();
            const id = row.querySelector(".search-id").textContent.toLowerCase();

            if ((name.includes(query) || id.includes(query)) && (!onlyUnpaid || row.classList.contains("has-balance"))) {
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
          if (countSpan) {
            countSpan.textContent = visibleCount + (visibleCount === 1 ? ' match' : ' matches');
          }
        });
      });

      // Student Dropdown Change Trigger
      document.getElementById("student-id").addEventListener("change", function() {
        const selectedOption = this.options[this.selectedIndex];
        if (!selectedOption.value) {
          document.getElementById("student-name").value = "";
          document.getElementById("amount").value = "";
          document.getElementById("student-standard-display").value = "";
          document.getElementById("student-standard").value = "";
          return;
        }
        document.getElementById("student-name").value = selectedOption.dataset.name || "";
        document.getElementById("amount").value = selectedOption.dataset.monthlyFee || "";
        document.getElementById("student-standard-display").value = selectedOption.dataset.standardName || "";
        document.getElementById("student-standard").value = selectedOption.dataset.standardId || "";

        // One line instead of two read-only boxes.
        const line = document.getElementById("fee-student-line");
        if (line) line.textContent = [selectedOption.dataset.name, selectedOption.dataset.standardName].filter(Boolean).join(" · ");

        // Month: the oldest month this student has not paid (and that is not marked N/A), found in the fee table on this page.
        try {
          const sid = selectedOption.dataset.studentId, batchName = selectedOption.dataset.standardName;
          const row = Array.from(document.querySelectorAll(".student-row")).find((r) => {
            const idEl = r.querySelector(".search-id");
            const sec = r.closest(".class-section");
            return idEl && idEl.textContent.trim() === sid && (!sec || !batchName || sec.textContent.includes(batchName));
          });
          if (row) {
            const cells = row.querySelectorAll("td.col-month");
            const monthSel = document.getElementById("month");
            const months = Array.from(monthSel.options).filter((o) => o.value).map((o) => o.value);
            for (let i = 0; i < cells.length && i < months.length; i++) {
              if (cells[i].querySelector(".unpaid")) { monthSel.value = months[i]; monthSel.dispatchEvent(new Event("change")); break; }
            }
          }
        } catch (e) { /* keep the month that was already chosen */ }

        // Method: the one used for the last payment recorded here.
        const lastMethod = localStorage.getItem("th_last_fee_method");
        const methodSel = document.getElementById("method");
        if (lastMethod && methodSel && !methodSel.value) methodSel.value = lastMethod;
      });

      // The calendar year is never typed: it follows from the month and the academic year being viewed.
      [["month", "year"], ["sheet-month", "sheet-year"]].forEach(([mid, yid]) => {
        const sel = document.getElementById(mid), yr = document.getElementById(yid), disp = document.getElementById("year-display");
        if (!sel || !yr) return;
        const sync = () => { const o = sel.options[sel.selectedIndex]; if (o && o.dataset.year) { yr.value = o.dataset.year; if (yid === "year" && disp) disp.textContent = o.dataset.year; } };
        sel.addEventListener("change", sync); sync();
      });

      // "Mark as N/A" swaps the payment fields for a reason — nothing is collected.
      const markNaBox = document.getElementById("mark-na");
      const paymentFields = document.getElementById("payment-fields");
      const naReasonField = document.getElementById("na-reason-field");
      const naReasonSelect = document.getElementById("na-reason-select");
      const naReasonOther = document.getElementById("na-reason-other");

      markNaBox.addEventListener("change", () => {
        const isNa = markNaBox.checked;
        paymentFields.classList.toggle("hidden", isNa);
        naReasonField.classList.toggle("hidden", !isNa);
        // Drop HTML5 validation on hidden fields, or the form can never submit.
        ["amount", "method", "date-paid"].forEach(id => {
          document.getElementById(id).required = !isNa;
        });
        document.getElementById("add-fee-submit").textContent = isNa ? "Mark as N/A ✓" : "Submit Fee ✓";
      });

      naReasonSelect.addEventListener("change", () => {
        const isOther = naReasonSelect.value === "__other";
        naReasonOther.classList.toggle("hidden", !isOther);
        if (isOther) naReasonOther.focus();
      });

      const selectedNaReason = () =>
        naReasonSelect.value === "__other" ? naReasonOther.value.trim() : naReasonSelect.value;

      // Submit Form Interceptor
      document.getElementById("add-fee-form").addEventListener("submit", async function(e) {
        e.preventDefault();

        const messageBox = document.getElementById("message-box");
        messageBox.classList.add("hidden");

        const showResult = (ok, text) => {
          messageBox.textContent = text;
          messageBox.className = ok
            ? "mt-4 p-3 rounded-lg text-center bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20 text-xs font-semibold"
            : "mt-4 p-3 rounded-lg text-center bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20 text-xs font-semibold";
          messageBox.classList.remove("hidden");
        };

        if (markNaBox.checked) {
          const reason = selectedNaReason();
          if (!reason) {
            showResult(false, "Please choose or type a reason.");
            return;
          }
          try {
            const res = await fetch("/teacher/fee_month_na", {
              method: "POST",
              headers: { "Content-Type": "application/json"},
              body: JSON.stringify({
                studentId: document.getElementById("student-id").value,
                month: document.getElementById("month").value,
                action: "mark",
                reason: reason
              })
            });
            const result = await res.json();
            if (result.success) {
              showResult(true, "Month marked as N/A.");
              setTimeout(() => { window.location.reload(); }, 1200);
            } else {
              showResult(false, result.message || "Could not mark this month.");
            }
          } catch (err) {
            showResult(false, "Network Error: Could not connect to server");
          }
          return;
        }

        const data = {
          studentId: document.getElementById("student-id").value,
          standard: document.getElementById("student-standard").value,
          amount: Number(document.getElementById("amount").value),
          month: document.getElementById("month").value,
          year: Number(document.getElementById("year").value),
          method: document.getElementById("method").value,
          datePaid: document.getElementById("date-paid").value
        };

        try {
          const res = await fetch("/teacher/add_fees", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"},
            body: JSON.stringify(data)});

          const result = await res.json();

          if (result.success) {
            try { localStorage.setItem("th_last_fee_method", data.method); } catch (e) { /* ignore */ }
            messageBox.textContent = result.message;
            messageBox.className = "mt-4 p-3 rounded-lg text-center bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20 text-xs font-semibold";
            messageBox.classList.remove("hidden");
            this.reset();
            setTimeout(() => { window.location.reload(); }, 1200);
          } else {
            messageBox.textContent = result.message;
            messageBox.className = "mt-4 p-3 rounded-lg text-center bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20 text-xs font-semibold";
            messageBox.classList.remove("hidden");
          }
        } catch(err) {
          messageBox.textContent = "Network Error: Could not connect to server";
          messageBox.className = "mt-4 p-3 rounded-lg text-center bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20 text-xs font-semibold";
          messageBox.classList.remove("hidden");
        }
      });

      const modalOverlay = document.getElementById("add-fee-modal");
      if (modalOverlay) {
        modalOverlay.addEventListener('click', function(e) {
          if(e.target === this) closeModal(this.id);
        });
      }

      // Auto-open modal if URL query param action=add is present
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

    function openAddModal() {
      document.getElementById('add-fee-modal').classList.add('open');
    }
    function openGenerateSheetModal() {
      document.getElementById('generate-sheet-modal').classList.add('open');
    }
    function closeModal(id) {
      document.getElementById(id).classList.remove('open');
    }
    
    // Add overlay listener for generate sheet modal
    document.addEventListener("DOMContentLoaded", () => {
      const genSheetOverlay = document.getElementById("generate-sheet-modal");
      if (genSheetOverlay) {
        genSheetOverlay.addEventListener('click', function(e) {
          if(e.target === this) closeModal(this.id);
        });
      }
    });

    // Confirm before deleting a fee payment: show exactly which one
    (function () {
      const dlg = document.getElementById('fee-del-dialog');
      if (!dlg || !dlg.showModal) return;
      let pending = null;
      document.addEventListener('submit', (e) => {
        const f = e.target.closest ? e.target.closest('.fee-del-form') : null;
        if (!f || f.dataset.confirmed) return;
        e.preventDefault();
        pending = f;
        const d = f.dataset, box = document.getElementById('fee-del-details');
        box.innerHTML = '';
        [['Student', d.student + (d.sid ? ' (' + d.sid + ')' : '')], ['Month', d.month], ['Amount', '\u20B9' + d.amount], ['Paid via', d.method], ['Paid on', d.date], ['Warning', d.method === 'Razorpay' ? 'Paid online. After deleting, the student may be able to pay this month again. Refund the payment in Razorpay if it should not stand.' : '']]
          .filter(r => r[1]).forEach(([k, v]) => {
            const dt = document.createElement('dt'); dt.className = 'text-theme-fdd'; dt.textContent = k;
            const dd = document.createElement('dd'); dd.className = 'font-bold'; dd.textContent = v;
            box.append(dt, dd);
          });
        dlg.showModal();
        document.getElementById('fee-del-cancel').focus();
      });
      document.getElementById('fee-del-cancel').addEventListener('click', () => { dlg.close(); pending = null; });
      document.getElementById('fee-del-confirm').addEventListener('click', () => {
        if (!pending) return;
        pending.dataset.confirmed = '1';
        const f = pending; pending = null; dlg.close(); f.submit();
      });
      dlg.addEventListener('click', (e) => { if (e.target === dlg) { dlg.close(); pending = null; } });
    })();
  