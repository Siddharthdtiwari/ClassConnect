    let unsavedCount = 0;
    const CSRF_TOKEN = "<%= typeof csrfToken !== 'undefined' ? csrfToken : '' %>";

    // Reason applied when marking cells N/A — picked once in the toolbar.
    function currentNaReason() {
      const sel = document.getElementById('global-na-reason');
      if (sel.value === '__other') return document.getElementById('global-na-reason-other').value.trim();
      return sel.value;
    }

    document.addEventListener('DOMContentLoaded', () => {
      const sel = document.getElementById('global-na-reason');
      const other = document.getElementById('global-na-reason-other');
      sel.addEventListener('change', () => {
        const isOther = sel.value === '__other';
        other.classList.toggle('hidden', !isOther);
        if (isOther) other.focus();
      });
    });

    // Flip a month between payable and "not applicable" (student joined mid-year /
    // was on a break). Saved immediately — it isn't part of the Commit batch.
    async function setMonthNa(btn, makeNa) {
      const cell = btn.closest('td');
      const reason = currentNaReason();

      if (makeNa && !reason) {
        showToast('Pick an N/A reason in the toolbar first.', 'bg-[var(--rt)]');
        document.getElementById('global-na-reason-other').focus();
        return;
      }

      cell.classList.add('cell-busy');

      try {
        const res = await fetch('/teacher/fee_month_na', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: cell.dataset.userId,
            month: cell.dataset.month,
            action: makeNa ? 'mark' : 'unmark',
            reason: reason
          })
        });
        const result = await res.json();

        if (!result.success) {
          showToast(result.message || 'Could not update month.', 'bg-[var(--rt)]');
          return;
        }

        cell.classList.toggle('na-cell', makeNa);
        const label = cell.querySelector('.na-cell-label');
        cell.querySelector('.na-reason-text').textContent = makeNa ? reason : '';
        label.title = makeNa
          ? `${cell.dataset.month} is not applicable — ${reason}. Click to make it payable again.`
          : `${cell.dataset.month} is not applicable. Click to make it payable again.`;

        if (makeNa) {
          // Drop any pending edit on this cell — it is no longer collectable.
          if (cell.classList.contains('changed-cell')) {
            cell.classList.remove('changed-cell');
            unsavedCount = Math.max(0, unsavedCount - 1);
            updateFloatingBar();
          }
          cell.querySelector('.data-amount').value = '';
          cell.classList.remove('paid-existing');
        }
        showToast(makeNa ? `${cell.dataset.month} marked N/A` : `${cell.dataset.month} is payable again`, 'bg-[var(--gt)]');
      } catch (e) {
        showToast('Network error: could not update month.', 'bg-[var(--rt)]');
      } finally {
        cell.classList.remove('cell-busy');
      }
    }

    function markDirty(element) {
      const cell = element.closest('td');
      
      // Calculate dirty status and show visual modified warning
      if (!cell.classList.contains('changed-cell')) {
        cell.classList.add('changed-cell');
        unsavedCount++;
        updateFloatingBar();
      }
      cell.classList.remove('saved-cell');

      const amountInput = cell.querySelector('.data-amount');
      const dateInput = cell.querySelector('.data-date');
      const methodInput = cell.querySelector('.data-method');

      const globalDate = document.getElementById('global-date').value;
      const globalMethod = document.getElementById('global-method').value;

      // Automatically fill date/method defaults if amount is typed
      if (amountInput.value && !dateInput.value) {
        dateInput.value = globalDate;
      }
      if (amountInput.value && element === amountInput) {
        if (!methodInput.value || methodInput.value === "") {
          methodInput.value = globalMethod;
        }
      }

      // Reactive highlight classes based on amount length
      if (amountInput.value && amountInput.value.trim() !== "") {
        cell.classList.add('paid-existing');
      } else {
        cell.classList.remove('paid-existing');
      }
    }
    
    function updateFloatingBar() {
      const bar = document.getElementById('floating-save-bar');
      const text = document.getElementById('unsaved-text');
      if (unsavedCount > 0) {
        text.innerText = `${unsavedCount} Modified`;
        bar.classList.add('visible');
      } else {
        bar.classList.remove('visible');
      }
    }

    async function saveAllChanges() {
      const changedCells = document.querySelectorAll('.changed-cell:not(.na-cell)');
      if (changedCells.length === 0) return;

      // Clearing an amount that was already paid deletes that payment, so ask first.
      const toRemove = [...changedCells].filter(c => c.classList.contains('paid-existing') && c.querySelector('.data-amount').value === '').length;
      if (toRemove && !(await askConfirm(`You cleared ${toRemove} payment(s) that were already recorded. Saving will delete them. Continue?`, 'Delete payments'))) return;

      const saveBtn = document.getElementById('save-btn');
      const originalText = saveBtn.innerHTML;
      saveBtn.innerHTML = `Saving...`;
      saveBtn.disabled = true;

      const updates = [];
      const sentCells = [];
      const skippedCells = [];

      changedCells.forEach(cell => {
        const amountInput = cell.querySelector('.data-amount');
        const amount = amountInput.value;
        const method = cell.querySelector('.data-method').value;
        const date = cell.querySelector('.data-date').value;

        // If it was already paid in DB but now it is empty, mark for deletion
        // (If cell didn't have data-originally-paid, it defaults to original check)
        const isDelete = cell.classList.contains('paid-existing') && amount === "";

        // A cell that is incomplete (or has a bad amount) is NOT sent: keep it highlighted and tell the user, never call it saved.
        const amt = Number(amount);
        if (!isDelete && (!amount || !method || !date || !Number.isInteger(amt) || amt <= 0)) { skippedCells.push(cell); return; }
        sentCells.push(cell);

        updates.push({
          studentId: cell.querySelector('.data-student-id').value,
          studentName: cell.querySelector('.data-student-name').value,
          standard: cell.querySelector('.data-standard').value,
          month: cell.querySelector('.data-month').value,
          year: cell.querySelector('.data-year').value,
          amount: isDelete ? null : Number(amount),
          method: method,
          datePaid: date,
          deleteAction: isDelete
        });
      });

      if (updates.length > 0) {
        try {
          const res = await fetch('/teacher/bulk_save', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ updates })
          });

          const result = await res.json();

          if (result.success) {
            showToast(skippedCells.length
              ? `Saved ${sentCells.length}. ${skippedCells.length} not saved: each needs a whole-rupee amount, a payment method and a date. They are still highlighted.`
              : "Saved Successfully!", skippedCells.length ? "bg-amber-600" : "bg-[var(--gt)]");
            sentCells.forEach(cell => {
              cell.classList.remove('changed-cell');
              
              const isDelete = cell.querySelector('.data-amount').value === "";
              if (isDelete) {
                cell.classList.remove('paid-existing');
              } else {
                cell.classList.add('paid-existing'); 
              }
              
              cell.classList.add('saved-cell');
              setTimeout(() => cell.classList.remove('saved-cell'), 1000);
            });
            unsavedCount = skippedCells.length;
            updateFloatingBar();
          } else {
            showToast("Error saving data.", "bg-[var(--rt)]");
          }
        } catch (e) {
          console.error(e);
          showToast("Network Error", "bg-[var(--rt)]");
        }
      } else if (skippedCells.length) {
        showToast(`Nothing saved: ${skippedCells.length} cell(s) need a whole-rupee amount, a payment method and a date.`, "bg-amber-600");
      }

      saveBtn.innerHTML = originalText;
      saveBtn.disabled = false;
    }

    function showToast(msg, bgClass) {
      const toast = document.getElementById('toast');
      document.getElementById('toast-msg').textContent = msg;
      toast.className = `fixed top-6 right-6 text-white px-5 py-3 rounded-xl shadow-lg transform transition-all duration-300 z-[200] font-medium flex items-center gap-2 border border-white/10 ${bgClass}`;
      requestAnimationFrame(() => {
        toast.classList.remove('-translate-y-32', 'opacity-0');
        toast.classList.add('translate-y-0', 'opacity-100');
      });
      setTimeout(() => {
        toast.classList.remove('translate-y-0', 'opacity-100');
        toast.classList.add('-translate-y-32', 'opacity-0');
      }, 3000);
    }
  