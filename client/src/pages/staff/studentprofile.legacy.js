                (function () {
                  var url = '/teacher/student/<%= student._id %>/remark', t = document.getElementById('remark-text'), s = document.getElementById('remark-status');
                  function post(path, body) { return fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }); }
                  document.getElementById('remark-draft').addEventListener('click', function () {
                    var b = this; b.disabled = true; s.textContent = 'Drafting...';
                    post('/draft').then(function (d) { if (d.success) { t.value = d.remark; s.textContent = d.source === 'ai' ? 'Draft ready (AI). Edit it, then save.' : 'Draft ready. Edit it, then save.'; } else { s.textContent = d.message || 'Could not draft.'; } })
                      .catch(function () { s.textContent = 'Could not draft. Try again.'; }).finally(function () { b.disabled = false; });
                  });
                  document.getElementById('remark-save').addEventListener('click', function () {
                    var b = this; b.disabled = true; s.textContent = 'Saving...';
                    post('', { remark: t.value }).then(function (d) { s.textContent = d.success ? (d.remark ? 'Saved. It will print on the report card.' : 'Cleared.') : (d.message || 'Could not save.'); if (d.success) t.value = d.remark; })
                      .catch(function () { s.textContent = 'Could not save. Try again.'; }).finally(function () { b.disabled = false; });
                  });
                })();
              

    document.addEventListener("DOMContentLoaded", () => {
      const dataWrapper = document.getElementById("chart-data-wrapper");
      let chartDataObject = { labels: [], data: [] };
      try {
        chartDataObject = JSON.parse(dataWrapper.dataset.chartData);
      } catch (err) {
        console.error("Failed to parse chart data:", err);
      }

      const scoreLabels = chartDataObject.labels;
      const scoreData = chartDataObject.data;

      const primaryColor = "#5d3a9b";

      if (scoreData.length > 0) {
        new Chart(document.getElementById("scoreChart"), {
          type: "line",
          data: {
            labels: scoreLabels,
            datasets: [{
              label: "Score Percentage",
              data: scoreData,
              borderColor: primaryColor,
              backgroundColor: "rgba(93, 58, 155, 0.05)",
              tension: 0.4,
              fill: true,
              pointBackgroundColor: primaryColor,
              pointRadius: 4,
              pointHoverRadius: 6}]},
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                display: false}},
            scales: {
              y: {
                beginAtZero: true,
                max: 100,
                ticks: {
                  color: "#9ca3af",
                  font: {
                    family: "Space Mono",
                    size: 9
                  }
                },
                grid: {
                  color: "rgba(0, 0, 0, 0.05)"}},
              x: {
                ticks: {
                  color: "#9ca3af",
                  font: {
                    family: "Space Mono",
                    size: 9
                  },
                  display: scoreLabels.length > 1
                },
                grid: {
                  display: false}}}}});
      }

      const activeToggle = document.getElementById('activeToggle');
      if (activeToggle) {
        activeToggle.addEventListener('change', async function() {
          // A second confirmation before locking a student out (or letting them back in).
          const wasChecked = this.checked;
          const who = <%- JSON.stringify(student.studentName) %>;
          const msg = wasChecked ? `Activate ${who}? They will be able to log in and use the app again.` : `Deactivate ${who}? They will only see a message to contact the centre. Fees, marks and attendance are kept.`;
          if (!(await askConfirm(msg, wasChecked ? 'Activate' : 'Deactivate'))) { this.checked = !wasChecked; return; }
          try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const response = await fetch(`/teacher/toggle_active/<%= student._id %>`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-csrf-token': csrfToken
              }
            });
            const data = await response.json();
            if (!data.success) {
              alert(data.message || 'Failed to toggle status');
              this.checked = !this.checked;
            }
          } catch (err) {
            console.error(err);
            alert('Error toggling status');
            this.checked = !this.checked;
          }
        });
      }
    });
  