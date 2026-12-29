    function openModal(id) { document.getElementById(id).classList.add('open'); }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', function(e){ if(e.target===this) closeModal(this.id); }));

    document.getElementById('ledger-mode').addEventListener('change', function() {
      const isRange = this.value === 'range';
      document.getElementById('ledger-month-fields').classList.toggle('hidden', isRange);
      document.getElementById('ledger-range-fields').classList.toggle('hidden', !isRange);
    });

    const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

    // Only months that actually have a recorded attendance date should be
    // selectable here — otherwise picking an empty month produces a blank PDF.
    let recordedDates = [];
    try {
      recordedDates = JSON.parse(document.getElementById('ledger-dates-data').textContent);
    } catch (err) {
      console.error("Failed to parse recorded attendance dates:", err);
    }
    const availableByYear = {}; // { year: Set(monthIndex 1-12) }
    recordedDates.forEach((dateStr) => {
      const [y, m] = dateStr.split('-').map(Number);
      if (!availableByYear[y]) availableByYear[y] = new Set();
      availableByYear[y].add(m);
    });
    const availableYears = Object.keys(availableByYear).map(Number).sort((a, b) => b - a);

    function populateLedgerYearAndMonth() {
      const yearSelect = document.getElementById('ledger-year');
      const monthSelect = document.getElementById('ledger-month');

      if (availableYears.length === 0) {
        yearSelect.innerHTML = '<option value="">No records</option>';
        monthSelect.innerHTML = '<option value="">No records</option>';
        return;
      }

      yearSelect.innerHTML = availableYears.map((y) => `<option value="${y}">${y}</option>`).join('');
      yearSelect.value = availableYears[0];
      populateLedgerMonths();
    }

    function populateLedgerMonths() {
      const yearSelect = document.getElementById('ledger-year');
      const monthSelect = document.getElementById('ledger-month');
      const selectedYear = parseInt(yearSelect.value, 10);
      const months = Array.from(availableByYear[selectedYear] || []).sort((a, b) => a - b);

      monthSelect.innerHTML = months.map((m) => `<option value="${m}">${MONTH_NAMES[m - 1]}</option>`).join('');
      if (months.length > 0) monthSelect.value = String(months[months.length - 1]);
    }

    document.getElementById('ledger-year').addEventListener('change', populateLedgerMonths);
    populateLedgerYearAndMonth();

    document.getElementById('download-ledger-form').addEventListener('submit', function(e) {
      e.preventDefault();
      const mode = document.getElementById('ledger-mode').value;
      const params = new URLSearchParams();
      params.set('mode', mode);
      if (mode === 'range') {
        const start = document.getElementById('ledger-start').value;
        const end = document.getElementById('ledger-end').value;
        if (!start || !end) { alert('Please select both a start and end date.'); return; }
        if (start > end) { alert('Start date must be before end date.'); return; }
        params.set('start', start);
        params.set('end', end);
      } else {
        params.set('month', document.getElementById('ledger-month').value);
        params.set('year', document.getElementById('ledger-year').value);
      }
      const studentToggle = document.getElementById('ledger-student-only');
      if (!studentToggle.closest('#ledger-student-toggle').classList.contains('hidden') && studentToggle.checked) {
        params.set('studentId', studentToggle.dataset.studentId);
        if (studentToggle.dataset.batch) params.set('batch', studentToggle.dataset.batch);
      }
      window.open(`/teacher/download_attendance_ledger?${params.toString()}`, '_blank');
      closeModal('download-ledger-modal');
    });
  

    window.addEventListener("load", function() {
      function alignStickyHeaders() {
        try {
          const row1 = document.querySelector('.row-1-header');
          if (!row1) return;

          const row1Height = row1.getBoundingClientRect().height - 1;
          const row2Headers = document.querySelectorAll('.row-2-header th');

          row2Headers.forEach(th => {
            th.style.top = `${row1Height}px`;
          });
        } catch (e) {
          console.error("Error aligning sticky headers:", e);
        }
      }

      alignStickyHeaders();
      setTimeout(alignStickyHeaders, 100);
      window.addEventListener('resize', alignStickyHeaders);

      const urlParams = new URLSearchParams(window.location.search);
      const highlightId = urlParams.get('student');
      const highlightBatch = urlParams.get('batch');
      if (highlightId) {
        const row = document.getElementById(`student-row-${highlightId}`);
        if (row) {
          setTimeout(() => {
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            row.style.transition = 'background-color 0.3s ease';
            row.style.backgroundColor = 'rgba(124, 58, 237, 0.18)';
            setTimeout(() => { row.style.backgroundColor = ''; }, 3000);
          }, 150);

          const nameEl = row.querySelector('.font-bold.text-theme-fg.text-sm');
          const studentName = nameEl ? nameEl.textContent.trim() : highlightId;
          document.getElementById('ledger-student-name').textContent = studentName;
          document.getElementById('ledger-student-only').dataset.studentId = highlightId;
          if (highlightBatch) document.getElementById('ledger-student-only').dataset.batch = highlightBatch;
          document.getElementById('ledger-student-toggle').classList.remove('hidden');
        }
      }
    });
  