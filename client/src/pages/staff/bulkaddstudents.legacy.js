    // OPTION A: CSV LOGIC
    let parsedData = [];

    document.getElementById('preview-btn').addEventListener('click', () => {
      const fileInput = document.getElementById('csv-file');
      if (!fileInput.files.length) return alert('Please select a CSV file first.');

      Papa.parse(fileInput.files[0], {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
          parsedData = results.data;
          const tbody = document.getElementById('preview-body');
          tbody.innerHTML = '';
          
          if(parsedData.length === 0) return alert('No valid rows found in CSV.');
          
          parsedData.forEach((row, index) => {
            tbody.innerHTML += `
              <tr class="border-b border-theme-bd">
                <td class="text-theme-fdd text-xs font-mono">${index + 1}</td>
                <td class="font-bold text-theme-fg">${row.studentName ? escapeHtml(row.studentName) : '<span class="text-brand-red font-semibold">Missing</span>'}</td>
                <td class="font-mono text-xs text-theme-pt font-bold">${row.studentId ? escapeHtml(row.studentId) : '<span class="text-brand-red font-semibold">Missing</span>'}</td>
                <td class="text-xs text-theme-fd">${row.batchId ? escapeHtml(row.batchId) : '<span class="text-brand-red font-semibold">Missing</span>'}</td>
                <td class="text-xs text-theme-fd">${row.mobileNo ? escapeHtml(row.mobileNo) : '<span class="text-brand-red font-semibold">Missing</span>'}</td>
                <td class="text-theme-fg font-semibold">&#8377;${escapeHtml(row.monthlyFee || '0')}</td>
                <td class="text-xs text-theme-fdd">${row.email ? escapeHtml(row.email) : '—'}</td>
                <td class="text-xs text-theme-fdd">${row.admissionDate ? escapeHtml(row.admissionDate) : '—'}</td>
                <td class="text-xs text-theme-fdd">${row.session ? escapeHtml(row.session) : 'NA'}</td>
                <td class="text-xs text-theme-fdd">${row.isActive === undefined || row.isActive === '' ? 'true' : row.isActive}</td>
              </tr>
            `;
          });
          document.getElementById('preview-section').classList.remove('hidden');
        },
        error: function(err) { alert('Error parsing CSV: ' + err.message); }
      });
    });

    document.getElementById('save-csv-btn').addEventListener('click', () => {
      if (!parsedData.length) return;
      saveToServer(parsedData, 'save-csv-btn', 'csv-save-status');
    });

    // OPTION B: MASS EDIT GRID LOGIC
    const gridBody = document.getElementById('grid-body');

    const batchesOptionsHtml = `
      <option value="" disabled selected>Select Batch</option>
      <% if (typeof batches !== 'undefined' && batches.length > 0) { %>
        <% batches.forEach(batch => { %>
          <option value="<%= batch._id %>"><%= batch.name %> (<%= batch.academicYear %>)</option>
        <% }) %>
      <% } %>
    `;

    document.getElementById('add-row-btn').addEventListener('click', () => {
      const tr = document.createElement('tr');
      tr.className = 'student-grid-row border-b border-theme-bd hover:bg-theme-bgch/40 transition-all';
      tr.innerHTML = `
        <td class="text-center text-xs text-theme-fdd italic p-2.5">New Row</td>
        <td class="editable-cell"><select class="grid-batch">${batchesOptionsHtml}</select></td>
        <td class="editable-cell"><input type="text" class="grid-id font-mono text-xs text-theme-pt font-bold" placeholder="New ID" required></td>
        <td class="editable-cell"><input type="text" class="grid-name font-bold text-sm" placeholder="Enter Name" required></td>
        <td class="editable-cell"><input type="email" class="grid-email" placeholder="student@example.com"></td>
        <td class="editable-cell"><input type="text" class="grid-pass" placeholder="(Default: Mobile)"></td>
        <td class="editable-cell"><input type="number" class="grid-fee font-semibold" placeholder="0"></td>
        <td class="editable-cell"><input type="text" class="grid-mobile" placeholder="Mobile No" required></td>
        <td class="editable-cell"><input type="date" class="grid-admission-date"></td>
        <td class="editable-cell">
          <select class="grid-session">
            <option value="NA" selected>N/A</option>
            <option value="Morning">Morning</option>
            <option value="Evening">Evening</option>
          </select>
        </td>
        <td class="editable-cell text-center"><input type="checkbox" class="grid-active-toggle" checked></td>
      `;
      gridBody.appendChild(tr);
      tr.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });

    document.getElementById('save-grid-btn').addEventListener('click', async () => {
      const rows = document.querySelectorAll('.student-grid-row');
      const dataToSave = [];
      let missingFields = false;

      rows.forEach(row => {
        const id = row.querySelector('.grid-id').value.trim();
        const name = row.querySelector('.grid-name').value.trim();
        const email = row.querySelector('.grid-email').value.trim();
        const batchId = row.querySelector('.grid-batch').value;
        const pass = row.querySelector('.grid-pass').value.trim();
        const fee = row.querySelector('.grid-fee').value;
        const mobile = row.querySelector('.grid-mobile').value.trim();
        const admissionDate = row.querySelector('.grid-admission-date').value;
        const session = row.querySelector('.grid-session').value;
        const isActive = row.querySelector('.grid-active-toggle').checked;
        const dbId = row.dataset.id || '';

        if (id && name && batchId && mobile) {
          dataToSave.push({
            id: dbId,
            studentId: id,
            studentName: name,
            email: email,
            batchId: batchId,
            password: pass,
            monthlyFee: fee ? Number(fee) : 0,
            mobileNo: mobile,
            admissionDate: admissionDate || undefined,
            session: session,
            isActive: isActive
          });
        } else if (id || name || mobile) {
          missingFields = true;
        }
      });

      if (dataToSave.length === 0) {
        alert("No valid rows to save.");
        return;
      }
      if (missingFields) {
        if(!(await askConfirm("Some rows are missing required fields (ID, Name, Mobile). They will be skipped. Continue?", "Skip them and save"))) {
          return;
        }
      }

      saveToServer(dataToSave, 'save-grid-btn', 'grid-save-status');
    });

    // GENERIC SERVER SAVE FUNCTION
    async function saveToServer(dataArray, btnId, statusId) {
      const btn = document.getElementById(btnId);
      const status = document.getElementById(statusId);
      
      const originalBtnText = btn.innerHTML;
      btn.disabled = true;
      btn.innerText = 'Saving...';
      status.className = 'text-xs font-bold font-mono uppercase tracking-wider ml-4 text-theme-fdd';
      status.innerText = 'Sending data to server...';
      status.classList.remove('hidden');

      try {
        const res = await fetch('/teacher/bulk_save_students', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dataArray)
        });
        
        const result = await res.json();
        
        if (result.success) {
          status.className = 'text-xs font-bold font-mono uppercase tracking-wider text-brand-green block mt-4';
          let msg = `Successfully processed ${result.inserted} student(s)!`;
          if(result.errors && result.errors.length > 0) {
            // Error text is shown as text, never parsed as HTML.
            status.textContent = msg;
            const box = document.createElement('span');
            box.className = 'text-brand-red mt-2 block';
            box.appendChild(document.createTextNode(`Found ${result.errors.length} skipped row(s):`));
            result.errors.forEach((e) => { box.appendChild(document.createElement('br')); box.appendChild(document.createTextNode(String(e))); });
            status.appendChild(document.createElement('br'));
            status.appendChild(box);
            btn.innerText = 'Completed with errors';
          } else {
            status.innerHTML = msg;
            btn.innerText = 'Saved!';
            setTimeout(() => { window.location.reload(); }, 1500);
          }
        } else {
          status.className = 'text-xs font-bold font-mono uppercase tracking-wider text-brand-red block mt-2';
          status.innerHTML = 'Error: ' + (result.error || 'Unknown error');
          btn.disabled = false;
          btn.innerHTML = originalBtnText;
        }
      } catch (e) {
        status.className = 'text-xs font-bold font-mono uppercase tracking-wider text-brand-red block mt-2';
        status.innerHTML = 'Network Error: ' + e.message;
        btn.disabled = false;
        btn.innerHTML = originalBtnText;
      }
    }
  