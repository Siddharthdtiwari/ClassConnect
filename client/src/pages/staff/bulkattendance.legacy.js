    function cycleStatus(cell) {
      const currentStatus = cell.getAttribute('data-status');
      let nextStatus = '';
      let nextClass = '';
      let nextText = '';

      if (currentStatus === '' || !currentStatus) {
        nextStatus = 'P';
        nextClass = 'status-P';
        nextText = 'P';
      } else if (currentStatus === 'P') {
        nextStatus = 'A';
        nextClass = 'status-A';
        nextText = 'A';
      } else if (currentStatus === 'A') {
        nextStatus = 'H';
        nextClass = 'status-H';
        nextText = 'H';
      } else if (currentStatus === 'H') {
        nextStatus = '';
        nextClass = 'status-empty';
        nextText = '-';
      }

      cell.className = `status-cell ${nextClass} border-r border-theme-bd`;
      cell.innerText = nextText;
      cell.setAttribute('data-status', nextStatus);

      cell.classList.add('is-modified');
    }

    async function saveAttendance() {
      const saveBtn = document.getElementById('save-btn');
      const originalText = saveBtn.innerHTML;
      saveBtn.innerHTML = `<span>Saving...</span>`;
      saveBtn.disabled = true;

      const modifiedCells = document.querySelectorAll('.status-cell.is-modified');
      const attendanceData = {};

      modifiedCells.forEach(cell => {
        const date = cell.dataset.date;
        const studentId = cell.dataset.student;
        const status = cell.getAttribute('data-status');
        const batch = cell.dataset.batch;

        // A blank cell is sent too: blank removes a mark that was saved before.
        if (status !== null) {
          if (!attendanceData[date]) {
            attendanceData[date] = [];
          }
          attendanceData[date].push({
            studentId,
            batch,
            status
          });
        }
      });

      try {
        const res = await fetch('/teacher/bulk_save_attendance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            attendanceData
          })
        });

        const result = await res.json();
        if (result.success) {
          showToast("Attendance Saved Successfully!", "green");
          document.querySelectorAll('.is-modified').forEach(el => el.classList.remove('is-modified'));
        } else {
          showToast("Error Saving Data", "red");
        }
      } catch (e) {
        console.error(e);
        showToast("Network Error", "red");
      } finally {
        saveBtn.innerHTML = originalText;
        saveBtn.disabled = false;
      }
    }

    function showToast(msg, theme) {
      const toast = document.getElementById('toast');
      toast.textContent = msg;
      
      let themeClasses = "";
      if (theme === "green") {
        themeClasses = "bg-green-500/10 text-brand-green border border-green-500/20";
      } else {
        themeClasses = "bg-red-500/10 text-brand-red border border-red-500/20";
      }
      
      toast.className = `fixed bottom-10 right-10 z-[100] p-3 rounded-lg text-center text-xs font-semibold shadow-lg transition-all duration-300 ${themeClasses}`;
      toast.classList.remove('translate-y-32');
      setTimeout(() => toast.classList.add('translate-y-32'), 3000);
    }
  