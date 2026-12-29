    var studentBatchName = window.__studentBatchName || "";

    function openAddModal() {
      document.getElementById('subject-rows').innerHTML = '';
      // reset pills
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
    function handleSubjectChange(sel) {
      const input = sel.nextElementSibling;
      if (sel.value === 'Other') {
        input.classList.remove('hidden');
        input.required = true;
      } else {
        input.classList.add('hidden');
        input.required = false;
        input.value = '';
      }
    }
    function addSubjectRow() {
      const rows = document.getElementById('subject-rows');
      const num = rows.children.length + 1;
      const div = document.createElement('div');
      div.className = 'subject-row-premium';
      
      const subjectOptions = typeof getSubjectOptionsHtml !== 'undefined' ? getSubjectOptionsHtml(studentBatchName) : '<option value="" disabled selected>Select Subject...</option>';

      div.innerHTML = `
        <span class="row-num">${num}</span>
        <div class="flex flex-col w-full">
          <select name="subjects[]" required class="srow-input cursor-pointer w-full" onchange="handleSubjectChange(this)">
            ${subjectOptions}
          </select>
          <input type="text" name="otherSubjects[]" placeholder="Type subject name..." class="srow-input w-full hidden mt-2" />
        </div>
        <input name="dates[]" type="date" required class="srow-input" />
        <input name="chapters[]" type="text" placeholder="Ch. 1, 2…" class="srow-input" />
        <button type="button" onclick="removeRow(this)" class="text-red-400 hover:text-red-600 hover:bg-red-500/10 p-2 rounded-full text-xl font-bold leading-none flex-shrink-0 transition-colors">&times;</button>`;
      rows.appendChild(div);
      renumberRows();
    }
    async function processOCR(input) {
      if (!input.files || !input.files[0]) return;
      const file = input.files[0];
      const btnText = document.getElementById('ocr-btn-text');
      const originalText = btnText.innerText;
      try {
        btnText.innerText = "Processing...";
        document.getElementById('ocr-btn').disabled = true;
        const formData = new FormData();
        formData.append('timetableImage', file);
        // Send available subjects so AI can match properly
        const subjectsList = typeof getSubjectsForBatch !== 'undefined' 
          ? getSubjectsForBatch(studentBatchName).filter(s => s !== 'Other')
          : [];
        formData.append('availableSubjects', JSON.stringify(subjectsList));
        const response = await window.__ttOcr(formData);
        const result = await response.json();
        if (result.success && result.data && Array.isArray(result.data)) {
          document.getElementById('subject-rows').innerHTML = '';
          result.data.forEach(item => addSubjectRow());
          const rows = document.querySelectorAll('.subject-row-premium');
          rows.forEach((row, i) => {
             const data = result.data[i];
             if(!data) return;
             const selects = row.querySelectorAll('select');
             const inputs = row.querySelectorAll('input');
             if(selects[0]) {
                 let val = data.subject || '';
                 if (val) {
                     selects[0].value = val;
                     if (!selects[0].value) {
                         const options = Array.from(selects[0].options);
                         const match = options.find(opt => opt.value.toLowerCase().includes(val.toLowerCase()) || val.toLowerCase().includes(opt.value.toLowerCase()));
                         if (match) {
                             selects[0].value = match.value;
                         } else {
                             selects[0].value = 'Other';
                             const otherInput = selects[0].nextElementSibling;
                             if (otherInput) {
                                 otherInput.classList.remove('hidden');
                                 otherInput.required = true;
                                 otherInput.value = val;
                             }
                         }
                     }
                 }
             }
             const regularInputs = row.querySelectorAll('input:not(.other-subject-input):not([name="otherSubjects[]"])');
             if(regularInputs[0]) regularInputs[0].value = data.date || '';
             if(regularInputs[1]) regularInputs[1].value = data.chapters || '';
          });
        } else {
          alert("Failed to parse image.");
        }
      } catch (err) {
        console.error(err);
        alert("An error occurred during AI processing.");
      } finally {
        btnText.innerText = originalText;
        document.getElementById('ocr-btn').disabled = false;
        input.value = '';
      }
    }
    function removeRow(btn) {
      btn.closest('.subject-row-premium').remove();
      renumberRows();
    }
    function renumberRows() {
      document.querySelectorAll('#subject-rows .row-num').forEach((el,i) => el.textContent = i+1);
    }
    function validateStudentForm() {
      if (!document.getElementById('hidden-examType').value) {
        alert("Please select an Exam Type (e.g. Unit Test 1) before saving.");
        return false;
      }
      return true;
    }
    function handleEditSubjectChange(sel) {
      const input = document.getElementById('edit-otherSubject');
      if (sel.value === 'Other') {
        input.classList.remove('hidden');
        input.required = true;
      } else {
        input.classList.add('hidden');
        input.required = false;
        input.value = '';
      }
    }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }
    function openEditModal(btn) {
      const form = document.getElementById('edit-form');
      form.action = '/student/timetable/edit/' + btn.dataset.id;
      document.getElementById('edit-examType').value = btn.dataset.examtype;
      
      const subjectDropdown = document.getElementById('edit-subject');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], studentBatchName);
      }
      subjectDropdown.value = btn.dataset.subject;
      
      const otherInput = document.getElementById('edit-otherSubject');
      if (!subjectDropdown.value) {
        subjectDropdown.value = 'Other';
        otherInput.value = btn.dataset.subject;
        otherInput.classList.remove('hidden');
        otherInput.required = true;
      } else {
        otherInput.value = '';
        otherInput.classList.add('hidden');
        otherInput.required = false;
      }
      
      document.getElementById('edit-examDate').value = btn.dataset.date;
      document.getElementById('edit-chapters').value = btn.dataset.chapters;
      document.getElementById('edit-modal').classList.add('open');
    }
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', function(e){ if(e.target===this) closeModal(this.id); }));

    // Tab filtering
    document.getElementById('exam-tabs').addEventListener('click', function(e) {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      this.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const type = btn.dataset.type;
      document.querySelectorAll('#entries-list [data-type]').forEach(row => {
        row.style.display = (type === 'All' || row.dataset.type === type) ? '' : 'none';
      });
    });

    // Auto-dismiss toasts
    setTimeout(() => {
      ['toast-success','toast-error'].forEach(id => { const el=document.getElementById(id); if(el) el.style.opacity='0'; setTimeout(()=> { if(el) el.style.display='none'; }, 300); });
    }, 4000);
  