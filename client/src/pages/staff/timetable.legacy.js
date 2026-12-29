    function handleAddBatchChange(selectEl) {
      const option = selectEl.options[selectEl.selectedIndex];
      const batchName = option ? option.text : '';
      const dropdowns = document.querySelectorAll('#subject-rows .srow-input[name="subjects[]"]');
      if(typeof updateSubjectDropdowns !== 'undefined') updateSubjectDropdowns(dropdowns, batchName);
    }
    
    function handleEditBatchChange(selectEl) {
      const option = selectEl.options[selectEl.selectedIndex];
      const batchName = option ? option.text : '';
      const editSubjectDropdown = document.getElementById('edit-subject');
      if(typeof updateSubjectDropdowns !== 'undefined') updateSubjectDropdowns([editSubjectDropdown], batchName);
    }

    function openAddModal() {
      document.getElementById('subject-rows').innerHTML = '';
      document.querySelectorAll('.etype-pill').forEach(p => p.classList.remove('selected'));
      document.getElementById('hidden-examType').value = '';
      addSubjectRow();
      document.getElementById('add-modal').classList.add('open');
    }
    function selectEtype(pill) {
      document.querySelectorAll('.etype-pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      document.getElementById('hidden-examType').value = pill.dataset.val;
    }
    function addSubjectRow() {
      const rows = document.getElementById('subject-rows');
      const num = rows.children.length + 1;
      const div = document.createElement('div');
      div.className = 'subject-row-premium';
      
      const addStandardSelect = document.getElementById('add-standard');
      const option = addStandardSelect.options[addStandardSelect.selectedIndex];
      const batchName = option && option.value ? option.text : '';
      const subjectOptions = typeof getSubjectOptionsHtml !== 'undefined' ? getSubjectOptionsHtml(batchName) : '<option value="" disabled selected>Select Subject...</option>';

      div.innerHTML = `
        <span class="row-num">${num}</span>
        <select name="subjects[]" required class="srow-input cursor-pointer bg-transparent py-1.5 focus:ring-0">
          ${subjectOptions}
        </select>
        <input name="dates[]" type="date" required class="srow-input py-1.5 focus:ring-0" />
        <input name="chapters[]" type="text" placeholder="Ch. 1, 2…" class="srow-input py-1.5 focus:ring-0" />
        <button type="button" onclick="removeRow(this)" class="text-brand-red hover:opacity-80 text-xl font-bold leading-none">&times;</button>`;
      rows.appendChild(div);
      renumberRows();
    }
    function removeRow(btn) { btn.closest('.subject-row-premium').remove(); renumberRows(); }
    function renumberRows() { document.querySelectorAll('#subject-rows .row-num').forEach((el,i) => el.textContent = i+1); }
    function validateTeacherForm() {
      if (!document.getElementById('hidden-examType').value) {
        alert("Please select an Exam Type (e.g. Unit Test 1) before saving.");
        return false;
      }
      return true;
    }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }
    function openEditModal(btn) {
      const form = document.getElementById('edit-form');
      form.action = '/teacher/timetable/edit/' + btn.dataset.id;
      
      const standardSelect = document.getElementById('edit-standard');
      standardSelect.value = btn.dataset.standard;
      
      const option = standardSelect.options[standardSelect.selectedIndex];
      const batchName = option ? option.text : '';
      const subjectDropdown = document.getElementById('edit-subject');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
        subjectDropdown.value = btn.dataset.subject;
      } else {
        subjectDropdown.value = btn.dataset.subject;
      }
      
      document.getElementById('edit-examType').value = btn.dataset.examtype;
      document.getElementById('edit-examDate').value = btn.dataset.date;
      document.getElementById('edit-chapters').value = btn.dataset.chapters;
      document.getElementById('edit-modal').classList.add('open');
    }
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', function(e){ if(e.target===this) closeModal(this.id); }));

    function filterExams(type) {
      document.querySelectorAll('.tab-filter').forEach(btn => {
        const isActive = btn.dataset.type === type;
        btn.className = 'tab-filter border transition-all ' +
          (isActive ? 'bg-purple-500/10 text-theme-pt border-purple-500/20' : 'bg-transparent text-theme-fdd border-theme-b hover:bg-theme-bgch hover:text-theme-fg');
      });
      document.querySelectorAll('.exam-row').forEach(row => {
        row.style.display = (type === 'All' || row.dataset.type === type) ? '' : 'none';
      });
    }
    const searchInput = document.getElementById('exam-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.toLowerCase();
        let any = false;
        document.querySelectorAll('.exam-row').forEach(row => {
          const subj = row.querySelector('.search-subject')?.textContent.toLowerCase() || '';
          const match = subj.includes(q);
          row.style.display = match ? '' : 'none';
          if (match) any = true;
        });
        const noRes = document.getElementById('no-results-msg');
        if (noRes) noRes.classList.toggle('hidden', any || !q);
      });
    }

    setTimeout(() => {
      ['toast-success','toast-error'].forEach(id => { const el=document.getElementById(id); if(el) el.style.display='none'; });
    }, 4000);

    function switchMainTab(tab) {
      const scheduleEl = document.getElementById('tab-schedule');
      const studentEl = document.getElementById('tab-student');
      const scheduleBtn = document.getElementById('tab-schedule-btn');
      const studentBtn = document.getElementById('tab-student-btn');
      if (tab === 'schedule') {
        scheduleEl.classList.remove('hidden');
        studentEl.classList.add('hidden');
        scheduleBtn.classList.add('active');
        studentBtn.classList.remove('active');
      } else {
        scheduleEl.classList.add('hidden');
        studentEl.classList.remove('hidden');
        studentBtn.classList.add('active');
        scheduleBtn.classList.remove('active');
      }
    }

    function toggleStudentCard(id) {
      const body = document.getElementById(id);
      const icon = document.getElementById(id + '-icon');
      if (body.classList.contains('hidden')) {
        body.classList.remove('hidden');
        icon.style.transform = 'rotate(180deg)';
      } else {
        body.classList.add('hidden');
        icon.style.transform = 'rotate(0deg)';
      }
    }
  