    // Modal open/close
    function openAddModal() {
      document.getElementById('add-modal').classList.add('open');
    }
    function closeModal(id) {
      document.getElementById(id).classList.remove('open');
    }
    document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', function(e) {
      if (e.target === this) closeModal(this.id);
    }));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeModal('add-modal');
        closeModal('edit-modal');
      }
    });

    // Edit modal
    function openEditModal(btn) {
      const id          = btn.dataset.id;
      const name        = btn.dataset.name;
      const description = btn.dataset.description;
      const isActive    = btn.dataset.active === 'true';
      const year        = btn.dataset.year;
      const whatsapp    = btn.dataset.whatsapp;
      const form = document.getElementById('edit-batch-form');
      form.action = '/teacher/edit_batch/' + id;
      document.getElementById('edit-name').value = name;
      document.getElementById('edit-description').value = description;
      document.getElementById('edit-whatsappLink').value = whatsapp || '';
      document.getElementById('edit-year-display').textContent = year;
      setEditStatus(isActive);
      document.getElementById('edit-modal').classList.add('open');
    }

    function setEditStatus(isActive) {
      document.getElementById('edit-isActive').value = isActive;
      document.querySelectorAll('.status-opt').forEach(el => el.classList.remove('selected'));
      if (isActive) {
        document.querySelector('.active-opt').classList.add('selected');
      } else {
        document.querySelector('.inactive-opt').classList.add('selected');
      }
    }

    // Form submit handlers
    document.getElementById('add-batch-form').addEventListener('submit', function() {
      const btn = document.getElementById('add-submit-btn');
      if (btn) { btn.disabled = true; btn.innerText = 'Creating...'; btn.style.opacity = '0.7'; }
    });
    document.getElementById('edit-batch-form').addEventListener('submit', function() {
      const btn = document.getElementById('edit-submit-btn');
      if (btn) { btn.disabled = true; btn.innerText = 'Saving...'; btn.style.opacity = '0.7'; }
    });

    // Search + Filter
    let currentFilter = 'all';

    function filterBatches(filter, el) {
      currentFilter = filter;
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
      if (el) el.classList.add('active');
      applyFilters();
    }

    document.addEventListener('DOMContentLoaded', () => {
      const searchInput = document.getElementById('batch-search');
      if (searchInput) searchInput.addEventListener('input', applyFilters);
    });

    function applyFilters() {
      const query = (document.getElementById('batch-search')?.value || '').toLowerCase().trim();
      const cards = document.querySelectorAll('.batch-card');
      const grid = document.getElementById('batch-grid');
      const noResults = document.getElementById('no-results-msg');
      let visible = 0;

      cards.forEach(card => {
        const name = card.dataset.name || '';
        const desc = card.dataset.desc || '';
        const status = card.dataset.status || '';
        const matchesSearch = !query || name.includes(query) || desc.includes(query);
        const matchesFilter = currentFilter === 'all' || status === currentFilter;
        if (matchesSearch && matchesFilter) {
          card.style.display = '';
          visible++;
        } else {
          card.style.display = 'none';
        }
      });

      if (cards.length > 0) {
        if (visible === 0) {
          if (grid) grid.style.display = 'none';
          if (noResults) noResults.style.display = '';
        } else {
          if (grid) grid.style.display = '';
          if (noResults) noResults.style.display = 'none';
        }
      }
    }
  