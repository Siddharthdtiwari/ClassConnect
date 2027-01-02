    document.addEventListener("DOMContentLoaded", () => {
      const standardFilter = document.getElementById("standard-filter");
      const testFilter = document.getElementById("test-filter");
      const studentListContainer = document.getElementById("student-list-container");
      const studentScoreList = document.getElementById("student-score-list");
      const saveScoresBtn = document.getElementById("save-scores-btn");
      const classwiseTables = document.getElementById("classwise-tables");

      function showFormMessage(message, type) {
        const box = document.getElementById('message-box');
        box.textContent = message;
        box.className = `mt-4 p-3 rounded-lg text-center text-xs font-semibold ${
          type === 'success' 
            ? 'bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20' 
            : 'bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20'
        }`;
        box.classList.remove('hidden');
        setTimeout(() => box.classList.add('hidden'), 3500);
      }

      // ---- Bulk entry (fills the table only; nothing is saved until "Save Test Scores") ----
      let currentTotal = null;
      const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
      const bulkReport = document.getElementById("bulk-report");
      const bulkPanel = document.getElementById("bulk-paste-panel");
      const bulkToggle = document.getElementById("bulk-paste-toggle");
      const ABSENT = new Set(["ab", "a", "absent", "abs", "-", "na", "n/a"]);

      function setPanel(open) {
        bulkPanel.classList.toggle("hidden", !open);
        bulkToggle.setAttribute("aria-expanded", String(open));
      }
      bulkToggle.addEventListener("click", () => setPanel(bulkPanel.classList.contains("hidden")));
      document.getElementById("bulk-cancel").addEventListener("click", () => setPanel(false));

      function splitLine(line) {
        // Pick the delimiter from characters outside quotes, so "Doe, John";21 is read as two cells.
        let bare = "", inq = false;
        for (const ch of line) { if (ch === '"') inq = !inq; else if (!inq) bare += ch; }
        const d = bare.includes("\t") ? "\t" : (bare.includes(";") ? ";" : ",");
        // minimal CSV: honour "quoted, names"
        const out = []; let cur = "", q = false;
        for (const ch of line) {
          if (ch === '"') q = !q;
          else if (ch === d && !q) { out.push(cur); cur = ""; }
          else cur += ch;
        }
        out.push(cur);
        return out.map((c) => c.trim());
      }

      function applyBulk(text) {
        const rows = Array.from(studentScoreList.querySelectorAll("tr"));
        const byId = new Map(), byName = new Map();
        rows.forEach((r) => {
          byId.set(norm(r.dataset.studentId), r);
          const n = norm(r.querySelector("td:nth-child(2)").textContent.replace(/Share\s*$/i, ""));
          byName.set(n, byName.has(n) ? null : r); // null = ambiguous name
        });
        const blank = [], filled = [], absent = [], missing = [], over = [], invalid = [], dup = [];
        const seen = new Set();
        const lines = String(text).split(/\r?\n/).filter((l) => l.trim() !== ""); // keep a trailing tab: it means "blank mark"
        lines.forEach((line, i) => {
          const cells = splitLine(line);
          if (cells.length < 2) { invalid.push(line.trim().slice(0, 30)); return; }
          // "ID,21,5" has three comma-separated cells: it could be 21.5 or a name with a comma. Refuse to guess.
          if (!line.includes("\t") && !line.includes(";") && !line.includes('"') && cells.length > 2 && /^\d+$/.test(cells[cells.length - 1]) && /^\d+$/.test(cells[cells.length - 2])) {
            invalid.push(`${cells[0]}: ambiguous (use a tab or ; between columns when marks have decimals)`); return;
          }
          const key = norm(cells[0]);
          let rawScore = cells[cells.length - 1];
          // European decimal comma ("21,5") only when the columns are split by ; or a tab.
          if (/^\d+,\d+$/.test(rawScore)) rawScore = rawScore.replace(",", ".");
          const isNum = /^-?\d+(\.\d+)?$/.test(rawScore);
          if (i === 0 && !isNum && !ABSENT.has(norm(rawScore)) && !byId.has(key) && !byName.has(key)) return; // header row
          const row = byId.get(key) || byName.get(key);
          if (!row) { missing.push(cells[0] || "(blank)"); return; }
          if (seen.has(row)) { dup.push(cells[0]); return; }
          const input = row.querySelector("input.score-input");
          if (rawScore === "") { blank.push(cells[0]); return; } // an empty cell never overwrites a mark
          if (ABSENT.has(norm(rawScore))) { seen.add(row); input.value = ""; absent.push(cells[0]); return; }
          if (!isNum) { invalid.push(`${cells[0]}: ${rawScore}`); return; }
          const v = parseFloat(rawScore);
          if (v < 0 || (currentTotal !== null && v > currentTotal)) { over.push(`${cells[0]} (${rawScore})`); return; }
          seen.add(row); input.value = v; filled.push(cells[0]);
        });
        const list = (a) => a.slice(0, 6).join(", ") + (a.length > 6 ? ` +${a.length - 6} more` : "");
        const parts = [`${filled.length} filled`];
        if (absent.length) parts.push(`${absent.length} absent`);
        if (blank.length) parts.push(`${blank.length} left unchanged (empty cell)`);
        const problems = [];
        if (missing.length) problems.push(`Not found in this batch: ${list(missing)}`);
        if (over.length) problems.push(`Outside 0 to ${currentTotal}: ${list(over)}`);
        if (invalid.length) problems.push(`Not understood: ${list(invalid)}`);
        if (dup.length) problems.push(`Listed twice (first kept): ${list(dup)}`);
        const ok = problems.length === 0;
        bulkReport.className = `mb-4 p-3 rounded-lg text-xs font-semibold border ${ok ? "border-[var(--gt)]/30 bg-[var(--gg)] text-brand-green" : "border-[var(--rt)]/30 bg-[var(--rg)] text-brand-red"}`;
        bulkReport.innerHTML = "";
        const head = document.createElement("div");
        head.textContent = `${parts.join(", ")}. Check the table, then press Save Test Scores.`;
        bulkReport.appendChild(head);
        problems.forEach((t) => { const d = document.createElement("div"); d.textContent = t; bulkReport.appendChild(d); });
        bulkReport.classList.remove("hidden");
        return filled.length + absent.length;
      }

      document.getElementById("bulk-apply").addEventListener("click", () => {
        const n = applyBulk(document.getElementById("bulk-paste-text").value);
        if (n) setPanel(false);
      });
      document.getElementById("bulk-file").addEventListener("change", async (e) => {
        const f = e.target.files[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 1024 * 1024) { showFormMessage("File is too large (max 1 MB).", "error"); return; }
        applyBulk(await f.text());
      });
      document.getElementById("bulk-clear-all").addEventListener("click", async () => {
        if (!(await askConfirm("Clear every mark in the table? Nothing is saved until you press Save.", "Clear marks"))) return;
        studentScoreList.querySelectorAll("input.score-input").forEach((i) => (i.value = ""));
        bulkReport.classList.add("hidden");
      });
      document.getElementById("bulk-template").addEventListener("click", () => {
        const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
        const lines = ["Student ID,Student Name,Marks (AB = absent)"];
        studentScoreList.querySelectorAll("tr").forEach((r) => {
          const name = r.querySelector("td:nth-child(2)").textContent.replace(/Share\s*$/i, "").trim();
          lines.push([q(r.dataset.studentId), q(name), r.querySelector("input.score-input").value].join(","));
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" }));
        a.download = `marks-${(testFilter.options[testFilter.selectedIndex]?.text || "test").replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.csv`;
        a.click(); URL.revokeObjectURL(a.href);
      });

      let pendingTest = "";
      standardFilter.addEventListener("change", async () => {
        const standard = standardFilter.value;
        testFilter.innerHTML = '<option value="">Select Test...</option>';
        testFilter.disabled = true;
        studentListContainer.classList.add("hidden");

        if (!standard) return;

        try {
          const res = await fetch(`/api/tests/${standard}`);
          const tests = await res.json();

          tests.forEach((t) => {
            const option = document.createElement("option");
            option.value = t._id;
            option.textContent = `${escapeHtml(t.testName)} — ${escapeHtml(t.subject)} (${t.topic})`;
            testFilter.appendChild(option);
          });

          testFilter.disabled = false;
          // Pick the test that was asked for (link from "Enter marks now") or the one used last time in this batch.
          const want = pendingTest || (localStorage.getItem("th_scores_batch") === standard ? localStorage.getItem("th_scores_test") : "");
          pendingTest = "";
          if (want && Array.from(testFilter.options).some((o) => o.value === want)) {
            testFilter.value = want;
            testFilter.dispatchEvent(new Event("change"));
          }
        } catch (err) {
          console.error("Error fetching tests:", err);
        }
      });

      testFilter.addEventListener("change", async () => {
        const testId = testFilter.value;
        const standard = standardFilter.value;
        if (!testId || !standard) return;
        try { localStorage.setItem("th_scores_batch", standard); localStorage.setItem("th_scores_test", testId); } catch (e) { /* ignore */ }

        try {
          const res = await fetch(`/api/scores/${standard}/${testId}`);
          const studentScores = await res.json();

          studentScoreList.innerHTML = "";
          bulkReport.classList.add("hidden");
          currentTotal = studentScores.length ? Number(studentScores[0].totalMarks) : null;
          studentScores.forEach((s) => {
            const row = document.createElement("tr");
            row.dataset.studentId = s.studentId;
            row.className = "hover:bg-theme-bgch/40 border-b border-theme-bd transition-all";
            
            let waBtn = "";
            if (s.mobileNo && s.score !== null) {
              const text = encodeURIComponent(`Hi ${escapeHtml(s.studentName)},\n\nYour marks for the ${s.testName} test are out!\n\nYou scored ${s.score}/${s.totalMarks}.\n\nKeep up the good work!`);
              waBtn = `<a target="_blank" href="https://wa.me/91${encodeURIComponent(s.mobileNo)}?text=${text}" class="ml-2 bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white border border-emerald-500/30 px-2 py-1 rounded flex items-center gap-1 transition-colors text-[12px] font-bold uppercase tracking-wider inline-flex">
                  <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> Share
                </a>`;
            }
            
            row.innerHTML = `
              <td class="font-mono text-xs text-theme-pt font-bold">${escapeHtml(s.studentId)}</td>
              <td class="font-bold text-theme-fg"><div class="flex items-center">${escapeHtml(s.studentName)}${waBtn}</div></td>
              <td class="text-center relative">
                <div class="flex items-center justify-center gap-2">
                  <input type="number" value="${s.score !== null ? s.score : ""}" 
                    placeholder="Marks (blank=AB)" min="0" max="${s.totalMarks}" step="any"
                    class="score-input px-4 py-1.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p font-mono text-sm w-36 font-extrabold text-center transition-all focus:ring-2 focus:ring-theme-pm/20">
                  <button type="button" onclick="this.previousElementSibling.value=''; this.previousElementSibling.focus();" class="px-2 py-1 text-[12px] font-bold rounded bg-red-100 text-red-600 border border-red-200 hover:bg-red-200 uppercase tracking-widest whitespace-nowrap transition-colors" title="Mark Absent">AB</button>
                </div>
              </td>
            `;
            studentScoreList.appendChild(row);
          });

          studentListContainer.classList.remove("hidden");
        } catch (err) {
          console.error("Error fetching scores:", err);
        }
      });

      const notifyBtn = document.getElementById("notify-scores-btn");
      notifyBtn.addEventListener("click", async () => {
        const testId = testFilter.value;
        if (!testId) return alert("Select standard and test.");
        if (!(await askConfirm("Email each student their saved mark for this test? Save the scores first. Students who already have their latest mark are skipped.", "Send emails"))) return;
        notifyBtn.disabled = true;
        const original = notifyBtn.innerHTML;
        notifyBtn.innerHTML = "<span>Sending...</span>";
        try {
          const res = await fetch("/api/scores/notify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ testId })
          });
          const data = await res.json();
          showFormMessage(data.message || (data.success ? "Done." : "Failed."), data.success ? "success" : "error");
        } catch (err) {
          showFormMessage("Network Error: could not send emails.", "error");
        } finally {
          notifyBtn.disabled = false;
          notifyBtn.innerHTML = original;
        }
      });

      saveScoresBtn.addEventListener("click", async () => {
        const testId = testFilter.value;
        const standard = standardFilter.value;
        if (!testId || !standard) return alert("Select standard and test.");

        saveScoresBtn.disabled = true;
        const originalText = saveScoresBtn.innerHTML;
        saveScoresBtn.innerHTML = `<span>Saving...</span>`;

        const rows = studentScoreList.querySelectorAll("tr");
        const scores = Array.from(rows).map((row) => {
          const val = parseFloat(row.querySelector("input").value);
          return {
            studentId: row.dataset.studentId,
            score: isNaN(val) ? null : val};
        });

        try {
          const res = await fetch("/api/scores/save", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"},
            body: JSON.stringify({
              testId,
              scores
            })});
          const data = await res.json();
          if (data.success) {
            showFormMessage(data.message, "success");
          } else {
            showFormMessage(data.message || "Failed to save scores.", "error");
          }
          renderConsolidatedClasswise();
        } catch (err) {
          console.error("Error saving scores:", err);
          showFormMessage("Network Error: Failed to save scores.", "error");
        } finally {
          saveScoresBtn.disabled = false;
          saveScoresBtn.innerHTML = originalText;
        }
      });

      async function renderConsolidatedClasswise() {
        try {
          const res = await fetch("/api/scores/consolidated_classwise");
          const data = await res.json();
          classwiseTables.innerHTML = "";

          // Calculate overall stats dynamically
          let totalTestsCount = 0;
          let totalStudentsCount = 0;
          let sumStudentAverages = 0;
          const testKeys = new Set();

          Object.keys(data).forEach(cls => {
            const { tests, students } = data[cls];
            if (!tests || !students) return;
            tests.forEach(t => testKeys.add(t._id.toString()));
            students.forEach(st => {
              let stTotal = 0;
              let stCount = 0;
              tests.forEach(t => {
                const raw = st.scores[t._id];
                if (raw !== undefined) {
                  if (typeof raw === 'object' && raw.score === null) {
                    // Do not include absent scores in total sum average computation
                  } else {
                    const pct = typeof raw === 'object' ? raw.percentage : raw;
                    stTotal += parseFloat(pct);
                    stCount++;
                  }
                }
              });
              if (stCount > 0) {
                sumStudentAverages += (stTotal / stCount);
                totalStudentsCount++;
              }
            });
          });

          document.getElementById("metric-total-tests").textContent = testKeys.size;
          if (totalStudentsCount > 0) {
            const avgPerf = (sumStudentAverages / totalStudentsCount).toFixed(1);
            document.getElementById("metric-average-score").textContent = `${avgPerf}%`;
          } else {
            document.getElementById("metric-average-score").textContent = "—";
          }

          const sortedClsKeys = Object.keys(data).sort((a, b) => {
            const getBatchOrderValue = (name) => {
              if (!name) return 999;
              const lowerName = name.toLowerCase();
              if (lowerName.includes("pre") || lowerName.includes("kg")) return 0;
              const match = lowerName.match(/^(\d+)/);
              if (match) return parseInt(match[1]);
              return 100;
            };
            return getBatchOrderValue(a) - getBatchOrderValue(b);
          });

          if (sortedClsKeys.length === 0) {
            classwiseTables.innerHTML = `
              <div class="p-10 text-center text-theme-fdd border border-theme-b rounded-xl bg-theme-bgc/20">
                <p class="text-3xl mb-2"></p>
                <p class="font-semibold text-sm">No consolidated scores found.</p>
              </div>
            `;
            return;
          }

          sortedClsKeys.forEach(cls => {
            const { tests, students } = data[cls];
            if (!tests.length || !students.length) return;

            const headerWrapper = document.createElement("div");
            headerWrapper.className = "flex items-center gap-3 mb-4 mt-6 pl-1";
            headerWrapper.innerHTML = `
              <div class="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
              <h3 class="text-lg font-bold tracking-tight text-theme-fg" style="font-family: 'Unbounded', sans-serif;">Batch: <span style="color: var(--pt);">${cls}</span></h3>
              <span class="text-xs font-semibold bg-purple-500/10 text-theme-pt border border-purple-500/20 px-2.5 py-1 rounded-full">${students.length} student${students.length !== 1 ? 's' : ''}</span>
            `;
            classwiseTables.appendChild(headerWrapper);

            const wrapper = document.createElement("div");
            wrapper.className = "table-container overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc mb-10";

            const table = document.createElement("table");
            table.className = "data-table w-full border-collapse text-sm";

            let header = `
              <thead>
                <tr class="grid-header-main border-b border-theme-bd text-white">
                  <th class="px-4 py-3 text-left font-semibold font-mono text-xs whitespace-nowrap" rowspan="2">ID</th>
                  <th class="px-4 py-3 text-left font-semibold font-mono text-xs whitespace-nowrap" rowspan="2">Student Name</th>`;
            tests.forEach(t => {
              header += `<th class="px-4 py-3 text-center font-bold font-mono text-xs whitespace-nowrap">${escapeHtml(t.testName)}</th>`;
            });
            header += `<th class="px-4 py-3 text-center font-bold font-mono text-xs whitespace-nowrap" rowspan="2" style="background: var(--pm) !important;">Avg %</th></tr>`;

            header += `<tr class="grid-header-sub border-b border-theme-bd">`;
            tests.forEach(t => {
              header += `<th class="px-3 py-1.5 text-center text-[12px] font-mono font-bold whitespace-nowrap">${escapeHtml(t.subject)} <span class="text-[12px] font-normal opacity-70">(${t.topic})</span></th>`;
            });
            header += `</tr></thead>`;

            let body = "<tbody>";
            students.forEach((st) => {
              body += `<tr class="hover:bg-theme-bgch/40 border-b border-theme-bd transition-all">`;
              body += `<td class="px-4 py-3 font-mono text-theme-pt text-xs font-bold whitespace-nowrap">${escapeHtml(st.studentId)}</td>`;
              body += `<td class="px-4 py-3 font-bold text-theme-fg whitespace-nowrap">${escapeHtml(st.studentName)}</td>`;

              let totalPct = 0, scoredCount = 0;
              tests.forEach(t => {
                const raw = st.scores[t._id];
                if (raw !== undefined) {
                  const pct = parseFloat(typeof raw === 'object' ? raw.percentage : raw);
                  const marksObtained = typeof raw === 'object' ? raw.score : '?';
                  
                  if (marksObtained === null) {
                    const colorStyles = "background: rgba(248,113,113,0.08); color: var(--rt); border: 1px solid rgba(248,113,113,0.15);";
                    body += `<td class="px-4 py-3 text-center border-r border-theme-bd font-mono" style="padding: 10px 4px;"><span class="inline-block px-2 py-0.5 rounded-md text-[12px] font-extrabold flex flex-col items-center gap-0.5 uppercase tracking-wider" style="${colorStyles}"><span>Absent</span></span></td>`;
                  } else {
                    totalPct += pct;
                    scoredCount++;
                    
                    let colorStyles = "";
                    if (pct >= 75) {
                      colorStyles = "background: rgba(52,211,153,0.08); color: var(--gt); border: 1px solid rgba(52,211,153,0.15);";
                    } else if (pct >= 50) {
                      colorStyles = "background: rgba(189,224,69,0.08); color: var(--lt); border: 1px solid rgba(189,224,69,0.15);";
                    } else {
                      colorStyles = "background: rgba(248,113,113,0.08); color: var(--rt); border: 1px solid rgba(248,113,113,0.15);";
                    }
                    
                    body += `<td class="px-4 py-3 text-center border-r border-theme-bd font-mono" style="padding: 10px 4px;"><span class="inline-block px-2 py-0.5 rounded-md text-xs font-extrabold flex flex-col items-center gap-0.5" style="${colorStyles}"><span>${marksObtained}/${t.totalMarks || '?'}</span><span class="opacity-75 text-[12px]">${pct.toFixed(1)}%</span></span></td>`;
                  }
                } else {
                  body += `<td class="px-4 py-3 text-center text-theme-fdd border-r border-theme-bd font-mono italic" style="padding: 10px 4px;">&mdash;</td>`;
                }
              });

              if (scoredCount > 0) {
                const avg = (totalPct / scoredCount).toFixed(1);
                
                let avgColorStyles = "";
                if (avg >= 75) {
                  avgColorStyles = "background: rgba(52,211,153,0.12); color: var(--gt); border: 1px solid rgba(52,211,153,0.2);";
                } else if (avg >= 50) {
                  avgColorStyles = "background: rgba(189,224,69,0.12); color: var(--lt); border: 1px solid rgba(189,224,69,0.2);";
                } else {
                  avgColorStyles = "background: rgba(248,113,113,0.12); color: var(--rt); border: 1px solid rgba(248,113,113,0.2);";
                }
                
                body += `<td class="px-4 py-3 text-center font-mono" style="padding: 10px 4px;"><span class="inline-block px-2.5 py-0.5 rounded-md text-xs font-black" style="${avgColorStyles}">${avg}%</span></td>`;
              } else {
                body += `<td class="px-4 py-3 text-center text-theme-fdd font-mono italic" style="padding: 10px 4px;">&mdash;</td>`;
              }

              body += `</tr>`;
            });
            body += "</tbody>";

            table.innerHTML = header + body;
            wrapper.appendChild(table);
            classwiseTables.appendChild(wrapper);
          });
        } catch (err) {
          console.error("Error rendering consolidated scores:", err);
        }
      }

      // Open straight on the batch/test asked for in the link, or on the last one used.
      (function () {
        const q = new URLSearchParams(window.location.search);
        const wantBatch = q.get("batch") || localStorage.getItem("th_scores_batch") || "";
        if (wantBatch && Array.from(standardFilter.options).some((o) => o.value === wantBatch)) {
          pendingTest = q.get("test") || "";
          standardFilter.value = wantBatch;
          standardFilter.dispatchEvent(new Event("change"));
        }
      })();

      renderConsolidatedClasswise();
    });
  