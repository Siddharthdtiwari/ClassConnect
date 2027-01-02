    function handleBatchChange(selectEl) {
      const option = selectEl.options[selectEl.selectedIndex];
      const batchName = option ? option.text : '';
      const subjectDropdown = document.getElementById('subject-select');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
      }
    }

    document.addEventListener("DOMContentLoaded", () => {
      const uploadForm = document.getElementById("upload-form");
      const messageBox = document.getElementById("message-box");
      const cancelEditBtn = document.getElementById("cancel-edit-btn");
      const formTitle = document.getElementById("form-title");
      const submitBtn = document.getElementById("submit-btn");
      const editIdInput = document.getElementById("edit-id");

      function showFormMessage(message, type) {
        messageBox.textContent = message;
        messageBox.className = `mt-4 p-3 rounded-lg text-center text-xs font-semibold ${
          type === 'success' 
            ? 'bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20' 
            : 'bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20'
        }`;
        messageBox.classList.remove('hidden');
        setTimeout(() => messageBox.classList.add('hidden'), 3500);
      }

      function resetForm() {
        uploadForm.reset();
        editIdInput.value = "";
        formTitle.textContent = "Upload New Resource";
        submitBtn.innerHTML = '<span>Publish Material ✓</span>';
        cancelEditBtn.classList.add("hidden");
      }

      cancelEditBtn.addEventListener("click", resetForm);

      uploadForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const fileInput = document.getElementById("file-upload");
        const linkInput = document.getElementById("link-input");
        const isEditing = !!editIdInput.value;

        if (!isEditing && !fileInput.files[0] && !linkInput.value.trim()) {
          showFormMessage("Please upload a file or provide an external link.", "error");
          return;
        }

        const formData = new FormData(uploadForm);
        
        try {
          const url = isEditing ? `/api/materials/${editIdInput.value}` : "/teacher/study_material";
          const method = isEditing ? "PUT" : "POST";

          submitBtn.disabled = true;
          submitBtn.innerHTML = '<span>Saving...</span>';

          const res = await fetch(url, {
            method: method,
            body: formData,
          });

          const data = await res.json();
          submitBtn.disabled = false;

          if (data.success) {
            showFormMessage(data.message, "success");
            setTimeout(() => window.location.reload(), 1500);
          } else {
            showFormMessage(data.message || data.error, "error");
            submitBtn.innerHTML = isEditing ? '<span>Update Material ✓</span>' : '<span>Publish Material ✓</span>';
          }
        } catch (error) {
          showFormMessage(error.message, "error");
          submitBtn.disabled = false;
          submitBtn.innerHTML = isEditing ? '<span>Update Material ✓</span>' : '<span>Publish Material ✓</span>';
        }
      });
    });

    function editMaterial(id, standard, batchName, subject, type, description, existingLink) {
      document.getElementById("edit-id").value = id;
      document.getElementById("batchId").value = standard;
      
      const subjectDropdown = document.getElementById('subject-select');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
      }
      subjectDropdown.value = subject;
      
      document.getElementById("material-type").value = type;
      document.getElementById("material-description").value = description;
      
      if (existingLink && existingLink.startsWith('http')) {
        document.getElementById("link-input").value = existingLink;
      } else {
        document.getElementById("link-input").value = "";
      }

      document.getElementById("form-title").textContent = "Edit Resource";
      document.getElementById("submit-btn").innerHTML = '<span>Update Material ✓</span>';
      document.getElementById("cancel-edit-btn").classList.remove("hidden");
      
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    document.addEventListener('click', (e) => {
      const editBtn = e.target.closest('button[data-action="edit"]');
      if (editBtn) {
        editMaterial(
          editBtn.dataset.id,
          editBtn.dataset.standard,
          editBtn.dataset.batchname,
          editBtn.dataset.subject,
          editBtn.dataset.type,
          editBtn.dataset.description,
          editBtn.dataset.link
        );
      }
    });

    async function deleteMaterial(btn) {
      const id = btn.dataset.materialId;
      if (!(await askConfirm(`Delete the study material "${btn.dataset.title || "this file"}"? Students will no longer see it.`, "Delete"))) return;

      btn.disabled = true;
      const originalText = btn.innerHTML;
      btn.innerHTML = 'Deleting...';

      try {
        const res = await fetch(`/api/materials/${id}`, {
          method: 'DELETE'
        });

        const data = await res.json();

        if (res.ok) {
          const card = btn.closest('.stat-card');
          if (card) {
            card.style.opacity = '0';
            setTimeout(() => card.remove(), 300);
          }
        } else {
          alert('Failed to delete: ' + (data.error || 'Unknown error'));
          btn.disabled = false;
          btn.innerHTML = originalText;
        }
      } catch (err) {
        console.error('Delete error:', err);
        alert('An error occurred trying to delete the material.');
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }

    // Repost handlers
    const currentAcademicYear = '<%= currentAcademicYear %>';

    async function repostSingle(btn) {
      const id = btn.dataset.materialId;
      const name = btn.dataset.subject;
      if (!(await askConfirm(`Repost "${name}" to the current academic year (${currentAcademicYear})?`, "Repost"))) {
        return;
      }

      btn.disabled = true;
      const originalText = btn.innerHTML;
      btn.innerHTML = 'Reposting...';

      try {
        const res = await fetch(`/api/materials/repost-single/${id}`, {
          method: 'POST'
        });
        const data = await res.json();
        alert(data.message);
        if (data.success) {
          window.location.reload();
        } else {
          btn.disabled = false;
          btn.innerHTML = originalText;
        }
      } catch (err) {
        console.error("Repost material error:", err);
        alert("An error occurred while reposting the material.");
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }

    async function repostBatch(btn) {
      const batchName = btn.dataset.batchName;
      const section = document.querySelector(`[data-standard-section="${String(batchName).replace(/(["\\])/g, '\\$1')}"]`);
      if (!section) return;
      const cards = section.querySelectorAll('button[data-material-id]');
      const ids = Array.from(cards).map(c => c.dataset.materialId);

      if (!ids.length) {
        alert("No materials found in this batch to repost.");
        return;
      }

      if (!(await askConfirm(`Repost all ${ids.length} materials of batch "${batchName}" to the current year (${currentAcademicYear})?`, "Repost all"))) {
        return;
      }

      btn.disabled = true;
      const originalText = btn.innerHTML;
      btn.innerHTML = 'Reposting...';

      try {
        const res = await fetch('/api/materials/repost-multiple', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids })
        });
        const data = await res.json();
        alert(data.message);
        if (data.success) {
          window.location.reload();
        } else {
          btn.disabled = false;
          btn.innerHTML = originalText;
        }
      } catch (err) {
        console.error("Repost batch error:", err);
        alert("An error occurred while reposting the batch.");
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }
  