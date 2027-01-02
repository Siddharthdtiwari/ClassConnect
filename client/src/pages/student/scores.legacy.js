
    document.addEventListener("DOMContentLoaded", () => {
      const tabs = document.getElementById("subject-tabs");
      const scoresArea = document.getElementById("scores-area");
      const scoresData = JSON.parse(document.getElementById("scores-data").dataset.scores);
      const studentBatchName = (window.__studentBatchName || '');
      
      const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const subjects = [...(typeof getSubjectsForBatch !== 'undefined' ? getSubjectsForBatch(studentBatchName) : [])];
      // A subject that has marks always gets its own tab, even when the class list above does not name it.
      Object.keys(scoresData || {}).forEach((k) => { if (k && !subjects.includes(k)) subjects.push(k); });
      let tabsHtml = `<button class="tab-pill active" data-subject="overall">Overall</button>`;
      subjects.forEach(sub => {
        tabsHtml += `<button class="tab-pill" data-subject="${esc(sub)}">${esc(sub)}</button>`;
      });
      tabs.innerHTML = tabsHtml;

      function getColor(percent) {
        if (percent >= 80) return "progress-bar-good";
        if (percent >= 50) return "progress-bar-average";
        return "progress-bar-poor";
      }

      function getGrade(percent) {
        if (percent >= 90) return { label: "A+", bg: "bg-emerald-500/10 border border-emerald-500/30", text: "text-emerald-500" };
        if (percent >= 80) return { label: "A",  bg: "bg-emerald-500/10 border border-emerald-500/30", text: "text-emerald-500" };
        if (percent >= 70) return { label: "B+", bg: "bg-blue-500/10 border border-blue-500/30",  text: "text-blue-500"  };
        if (percent >= 60) return { label: "B",  bg: "bg-blue-500/10 border border-blue-500/30",  text: "text-blue-500"  };
        if (percent >= 50) return { label: "C",  bg: "bg-amber-500/10 border border-amber-500/30",text: "text-amber-500"};
        return { label: "D", bg: "bg-red-500/10 border border-red-500/30", text: "text-red-500" };
      }

      function render(subject) {
        let tests = [];
        if (subject === "overall") {
          for (const key in scoresData) {
            const arr = scoresData[key] || [];
            arr.forEach(t => { if (!t.subject) t.subject = key; tests.push(t); });
          }
          tests.sort((a, b) => {
            const numA = parseInt((a.testName || "").match(/\d+/)?.[0] ?? 0);
            const numB = parseInt((b.testName || "").match(/\d+/)?.[0] ?? 0);
            return numA - numB;
          });
        } else {
          tests = scoresData[subject] || [];
        }

        if (!tests.length) {
          scoresArea.innerHTML = `
            <div class="text-center py-16 border-2 border-dashed border-theme-bd rounded-2xl">
              <div class="text-5xl mb-4 drop-shadow-md flex justify-center"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.4"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg></div>
              <h3 class="text-lg font-unbounded font-bold text-theme-fg">No Scores Yet</h3>
              <p class="mt-2 text-theme-fdd font-mono text-xs uppercase tracking-widest">No test scores available for <strong class="text-theme-fd">${subject === 'overall' ? 'any subject' : subject}</strong> yet.</p>
            </div>`;
          return;
        }

        // ── Summary Stats ──
        const totalTests = tests.length;
        let validTestsCount = 0;
        const avgPercent = tests.reduce((sum, t) => {
          if (t.score === null) return sum;
          validTestsCount++;
          return sum + ((Number(t.score) / (Number(t.total) || 100)) * 100);
        }, 0) / (validTestsCount || 1);
        const subjectsAttempted = new Set(tests.map(t => t.subject)).size;
        const avgColor = validTestsCount === 0 ? "#9ca3af" : (avgPercent >= 80 ? "#10b981" : avgPercent >= 50 ? "#f59e0b" : "#ef4444");

        const summaryHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            <div class="stat-card shadow-inner" style="background: linear-gradient(135deg, rgba(124,58,237,0.1), rgba(124,58,237,0.02)); border-color: rgba(124,58,237,0.2);">
              <p class="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-pt mb-2">Tests Taken</p>
              <p class="text-5xl font-unbounded font-extrabold text-theme-fg drop-shadow-sm">${totalTests}</p>
            </div>
            <div class="stat-card shadow-inner" style="background: linear-gradient(135deg, rgba(16,185,129,0.1), rgba(16,185,129,0.02)); border-color: rgba(16,185,129,0.2);">
              <p class="text-[12px] font-mono font-bold uppercase tracking-widest text-emerald-500 mb-2">Average Score</p>
              <p class="text-5xl font-unbounded font-extrabold drop-shadow-sm" style="color:${avgColor}">${avgPercent.toFixed(1)}<span class="text-2xl">%</span></p>
            </div>
            <div class="stat-card shadow-inner" style="background: linear-gradient(135deg, rgba(59,130,246,0.1), rgba(59,130,246,0.02)); border-color: rgba(59,130,246,0.2);">
              <p class="text-[12px] font-mono font-bold uppercase tracking-widest text-blue-500 mb-2">Subjects</p>
              <p class="text-5xl font-unbounded font-extrabold text-theme-fg drop-shadow-sm">${subjectsAttempted}</p>
            </div>
          </div>`;

        // ── Score Cards ──
        const cardsHTML = `
          <h3 class="text-2xl font-unbounded font-extrabold text-theme-pt mb-6 border-b border-theme-bd pb-4 drop-shadow-sm">
            ${subject === "overall" ? "All Test Results" : subject + " — Test Results"}
          </h3>
          <div class="space-y-5">
            ${tests.map(test => {
              const isAbsent = test.score === null;
              const total   = Number(test.total) || 100;
              const score   = isAbsent ? 'Absent' : (Number(test.score) || 0);
              const percent = isAbsent ? 0 : ((Number(test.score) / total) * 100);
              const colorClass = isAbsent ? 'bg-red-200' : getColor(percent);
              const grade = isAbsent ? { label: "AB", bg: "bg-red-500/10 border border-red-500/30", text: "text-red-500" } : getGrade(percent);
              return `
                <div class="score-card p-5 sm:p-6 shadow-sm">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <!-- Left: icon + info -->
                    <div class="flex items-center gap-5 min-w-0">
                      <div class="flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ${grade.bg}">
                        <span class="font-unbounded font-extrabold text-xl ${grade.text}">${grade.label}</span>
                      </div>
                      <div class="min-w-0">
                        <p class="font-unbounded font-bold text-theme-fg text-lg truncate mb-2">${escapeHtml(test.testName || "Test")}</p>
                        <div class="flex flex-wrap items-center gap-3">
                          <span class="text-[12px] font-mono font-bold px-3 py-1 rounded-full bg-theme-p/10 text-theme-pt border border-theme-p/30 uppercase tracking-widest">${escapeHtml(test.subject)}</span>
                          ${test.topic ? `<span class="text-xs font-mono text-theme-fd uppercase tracking-wide">TOPIC: <span class="font-bold text-theme-fg">${escapeHtml(test.topic)}</span></span>` : ""}
                        </div>
                      </div>
                    </div>
                    <!-- Right: score + Q.Paper -->
                    <div class="flex-shrink-0 flex flex-col sm:items-end items-start gap-2 sm:mt-0 mt-4 border-t sm:border-t-0 border-theme-bd pt-4 sm:pt-0">
                      <div class="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                        ${test.questionPaper ? `<a href="/public/test/${test.testId}/${test.signature}" target="_blank" class="qp-btn"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>Q. Paper</a>` : (test.locked ? `<span class="text-xs font-mono font-bold text-theme-fdd uppercase tracking-wider">Paper opens ${new Date(test.unlocksAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</span>` : "")}
                        <div class="text-right">
                           <p class="text-3xl font-unbounded font-extrabold ${isAbsent ? 'text-red-500' : 'text-theme-fg'} leading-none drop-shadow-sm">${score}${isAbsent ? '' : `<span class="text-sm font-mono font-bold text-theme-fd uppercase tracking-widest ml-1">/ ${total}</span>`}</p>
                           <p class="text-xs font-mono font-bold uppercase tracking-widest mt-1" style="color: ${isAbsent ? 'var(--rt)' : (percent >= 80 ? 'var(--gt)' : percent >= 50 ? 'var(--amt)' : 'var(--rt)')}">${isAbsent ? 'ABSENT' : `${percent.toFixed(1)}% SCORE`}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <!-- Progress bar -->
                  <div class="progress-track mt-6">
                    <div class="${colorClass} progress-bar" data-width="${isAbsent ? 0 : percent.toFixed(2)}"></div>
                  </div>
                </div>`;
            }).join("")}
          </div>`;

        scoresArea.innerHTML = summaryHTML + cardsHTML;

        scoresArea.querySelectorAll(".progress-bar").forEach((bar, i) => {
          setTimeout(() => bar.style.width = `${bar.dataset.width}%`, 50 + i * 50);
        });
      }

      tabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-pill");
        if (btn) {
          tabs.querySelectorAll(".tab-pill").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          render(btn.dataset.subject);
        }
      });

      const active = tabs.querySelector(".tab-pill.active");
      if (active) render(active.dataset.subject);
    });
  