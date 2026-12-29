    function openModal(id) { document.getElementById(id).classList.add('open'); }
    function closeModal(id) { document.getElementById(id).classList.remove('open'); }
    
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', function(e){ if(e.target===this) closeModal(this.id); }));

    function handleCategoryChange(sel) {
      const staffContainer = document.getElementById('staff-select-container');
      if (sel.value === 'Salary') {
        staffContainer.classList.remove('hidden');
      } else {
        staffContainer.classList.add('hidden');
        document.getElementById('staffName-select').value = '';
      }
    }

    // Search filter
    const searchInput = document.getElementById('transaction-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.toLowerCase();
        let any = false;
        document.querySelectorAll('.transaction-row').forEach(row => {
          const cat = row.querySelector('.search-category')?.textContent.toLowerCase() || '';
          const desc = row.querySelector('.search-desc')?.textContent.toLowerCase() || '';
          const match = cat.includes(q) || desc.includes(q);
          row.style.display = match ? '' : 'none';
          if (match) any = true;
        });
        const noRes = document.getElementById('no-results-msg');
        if (noRes) noRes.classList.toggle('hidden', any || !q);
      });
    }

    // Auto-dismiss toasts
    setTimeout(() => {
      ['toast-success','toast-error'].forEach(id => { 
        const el = document.getElementById(id); 
        if(el) { 
          el.style.opacity = '0'; 
          setTimeout(() => { if(el) el.style.display = 'none'; }, 300); 
        } 
      });
    }, 4000);
  