    document.addEventListener("DOMContentLoaded", function() {
      const calendarBody = document.getElementById("calendar-body");
      const monthYearEl = document.getElementById("month-year");
      const prevMonthBtn = document.getElementById("prev-month");
      const nextMonthBtn = document.getElementById("next-month");
      const prevDayBtn = document.getElementById("prev-day");
      const nextDayBtn = document.getElementById("next-day");
      const currentDateDisplay = document.getElementById("current-date-display");
      const studentAttendanceList = document.getElementById("student-attendance-list");
      const saveAttendanceBtn = document.getElementById("save-attendance-btn");
      const messageBox = document.getElementById("message-box");
      const markAllPBtn = document.getElementById("mark-all-p");
      const markAllABtn = document.getElementById("mark-all-a");
      const markAllHBtn = document.getElementById("mark-all-h");

      // Only the days of the academic year being viewed (May to April): the page opens on today when it is inside the year,
      // otherwise on the nearest end, and the month and day buttons stop at the edges.
      const ayEl = document.getElementById("ay-range");
      const AY_START = ayEl ? new Date(ayEl.dataset.start + "T00:00:00") : null;
      const AY_END = ayEl ? new Date(ayEl.dataset.end + "T00:00:00") : null;
      const clampDay = (d) => { if (!AY_START) return d; if (d < AY_START) return new Date(AY_START); if (d > AY_END) return new Date(AY_END); return d; };
      const monthIndex = (d) => d.getFullYear() * 12 + d.getMonth();
      let currentDate = clampDay(new Date());
      let selectedDate = clampDay(new Date());

      let allStudents, attendanceFromServer;
      try {
        allStudents = JSON.parse(document.getElementById("students-data").textContent);
        attendanceFromServer = JSON.parse(document.getElementById("attendance-data").textContent);
      } catch (err) {
        console.error("Failed to parse attendance page data:", err);
        alert("This page failed to load correctly. Please refresh.");
        return;
      }

      const savedAttendance = attendanceFromServer || {};

      function showMessage(message, type = "success") {
        messageBox.textContent = message;
        messageBox.className = `fixed bottom-10 right-10 z-[100] p-3 rounded-lg text-center text-xs font-semibold shadow-lg ${
            type === "success"
              ? "bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20"
              : "bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20"
          }`;
        messageBox.classList.remove("hidden");
        setTimeout(() => messageBox.classList.add("hidden"), 3500);
      }

      function formatDateKey(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      }

      // studentId alone is ambiguous — the same human-readable ID can repeat across
      // different batches, so every lookup into the attendance map must pair it with batch.
      function attendanceKey(studentId, batchId) {
        return `${studentId}|${batchId || ""}`;
      }

      function formatDateDisplay(date) {
        return date.toDateString();
      }

      function renderCalendar() {
        if (AY_START) {
          prevMonthBtn.disabled = monthIndex(currentDate) <= monthIndex(AY_START);
          nextMonthBtn.disabled = monthIndex(currentDate) >= monthIndex(AY_END);
          prevMonthBtn.style.opacity = prevMonthBtn.disabled ? "0.35" : "";
          nextMonthBtn.style.opacity = nextMonthBtn.disabled ? "0.35" : "";
        }
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        monthYearEl.textContent = `${currentDate.toLocaleString("default", {
            month: "long",
          })} ${year}`;
        calendarBody.innerHTML = "";

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        let savedDaysCount = 0;

        for (let i = 0; i < firstDay; i++) {
          calendarBody.appendChild(document.createElement("div"));
        }

        for (let day = 1; day <= daysInMonth; day++) {
          const dayEl = document.createElement("div");
          dayEl.textContent = day;
          dayEl.classList.add("calendar-day");

          const mm = String(month + 1).padStart(2, "0");
          const dd = String(day).padStart(2, "0");
          const dateKey = `${year}-${mm}-${dd}`;

          if (
            savedAttendance[dateKey] &&
            Object.keys(savedAttendance[dateKey]).length > 0
          ) {
            dayEl.classList.add("day-saved");
            savedDaysCount++;
          }

          if (
            selectedDate &&
            day === selectedDate.getDate() &&
            month === selectedDate.getMonth() &&
            year === selectedDate.getFullYear()
          ) {
            dayEl.classList.add("day-selected");
          }

          dayEl.addEventListener("click", () => {
            selectedDate = new Date(year, month, day);
            renderCalendar();
            renderAttendanceTable();
          });

          calendarBody.appendChild(dayEl);
        }

        document.getElementById("metric-saved-days").textContent = savedDaysCount;
      }

      function renderAttendanceTable() {
        const dateKey = formatDateKey(selectedDate);
        const attendanceForDate = savedAttendance[dateKey] || {};

        currentDateDisplay.textContent = formatDateDisplay(selectedDate);
        studentAttendanceList.innerHTML = "";

        allStudents.forEach((student) => {
          let status = attendanceForDate[attendanceKey(student.studentId, student.batch && student.batch._id)];
          if (!status) {
            status = student.isActive === false ? "A" : "P";
          }
          const row = document.createElement("tr");
          row.dataset.studentId = student.studentId;
          row.dataset.batchId = (student.batch && student.batch._id) || "";
          row.dataset.batchName = (student.batch && student.batch.name) || "";
          row.dataset.session = student.session || "NA";
          row.className = "hover:bg-theme-bgch/40 border-b border-theme-bd transition-all";
          if (student.isActive === false) {
            row.style.display = 'none';
          }

          row.innerHTML = `
                <td class="px-4 py-3 font-bold text-theme-fg">
                  <div class="flex items-center justify-between">
                    <span>${escapeHtml(student.studentName)}</span>
                    ${student.mobileNo && status === 'A' ? 
                      `<a target="_blank" href="https://wa.me/91${encodeURIComponent(student.mobileNo)}?text=${encodeURIComponent(`Hi ${escapeHtml(student.studentName)},\n\nYou were marked absent for the ${student.batch && student.batch.name ? student.batch.name : 'class'} on ${formatDateDisplay(selectedDate)}.\n\nPlease let us know the reason or catch up on the study material.\n\nThank you!`)}" class="bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white border border-emerald-500/30 px-2 py-1 rounded-md flex items-center gap-1 transition-colors text-[12px] font-bold uppercase tracking-wider ml-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> Notify
                      </a>` 
                      : ''}
                  </div>
                </td>
                <td class="px-4 py-3 font-mono text-xs text-theme-pt font-bold">${escapeHtml(student.studentId)}</td>
                <td class="px-4 py-3 text-center">
                  <div class="inline-flex gap-2 justify-center items-center">
                    <button class="attendance-status-btn ${status === "P" ? "active" : ""}" data-status="P" title="Present">P</button>
                    <button class="attendance-status-btn ${status === "A" ? "active" : ""}" data-status="A" title="Absent">A</button>
                    <button class="attendance-status-btn ${status === "H" ? "active" : ""}" data-status="H" title="Holiday">H</button>
                  </div>
                </td>
            `;
          studentAttendanceList.appendChild(row);
        });

        applyFilters();
      }

      // Batch / Session filters
      const filterBatchSelect = document.getElementById("filter-batch");
      const filterSessionSelect = document.getElementById("filter-session");

      function populateFilterOptions() {
        const batchNames = Array.from(new Set(allStudents.map(s => (s.batch && s.batch.name) || "").filter(Boolean))).sort();
        batchNames.forEach(name => {
          const opt = document.createElement("option");
          opt.value = name;
          opt.textContent = name;
          filterBatchSelect.appendChild(opt);
        });

        const sessions = Array.from(new Set(allStudents.map(s => s.session || "NA")));
        const hasRealSessions = sessions.some(s => s !== "NA");
        if (hasRealSessions) {
          ["Morning", "Evening", "NA"].forEach(s => {
            if (sessions.includes(s)) {
              const opt = document.createElement("option");
              opt.value = s;
              opt.textContent = s === "NA" ? "N/A" : s;
              filterSessionSelect.appendChild(opt);
            }
          });
        } else {
          // Nobody uses sessions in this cohort -- no point showing the filter.
          filterSessionSelect.closest(".flex.items-center.gap-2").style.display = "none";
        }
      }

      function applyFilters() {
        const batchFilter = filterBatchSelect.value;
        const sessionFilter = filterSessionSelect.value;

        studentAttendanceList.querySelectorAll("tr").forEach(row => {
          const student = allStudents.find(s => s.studentId === row.dataset.studentId);
          if (student && student.isActive === false) {
            row.style.display = "none";
            return;
          }
          const batchMatch = batchFilter === "all" || row.dataset.batchName === batchFilter;
          const sessionMatch = sessionFilter === "all" || row.dataset.session === sessionFilter;
          row.style.display = (batchMatch && sessionMatch) ? "" : "none";
        });
      }

      filterBatchSelect.addEventListener("change", applyFilters);
      filterSessionSelect.addEventListener("change", applyFilters);
      populateFilterOptions();

      prevMonthBtn.addEventListener("click", () => {
        if (AY_START && monthIndex(currentDate) <= monthIndex(AY_START)) return;
        currentDate.setDate(1);
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
      });
      nextMonthBtn.addEventListener("click", () => {
        if (AY_START && monthIndex(currentDate) >= monthIndex(AY_END)) return;
        currentDate.setDate(1);
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
      });
      prevDayBtn.addEventListener("click", () => {
        if (AY_START && selectedDate <= AY_START) return;
        selectedDate.setDate(selectedDate.getDate() - 1);
        currentDate = new Date(selectedDate);
        renderCalendar();
        renderAttendanceTable();
      });
      nextDayBtn.addEventListener("click", () => {
        if (AY_END && selectedDate >= AY_END) return;
        selectedDate.setDate(selectedDate.getDate() + 1);
        currentDate = new Date(selectedDate);
        renderCalendar();
        renderAttendanceTable();
      });

      studentAttendanceList.addEventListener("click", (e) => {
        if (e.target.classList.contains("attendance-status-btn")) {
          const studentRow = e.target.closest("tr");
          studentRow
            .querySelectorAll(".attendance-status-btn")
            .forEach((btn) => btn.classList.remove("active"));
          e.target.classList.add("active");
        }
      });

      function markAll(status) {
        // Only the currently filtered-into-view rows -- "All P" while filtered to
        // Morning session shouldn't silently also mark the hidden Evening students.
        const rows = studentAttendanceList.querySelectorAll("tr");
        rows.forEach((row) => {
          if (row.style.display === "none") return;
          row.querySelectorAll(".attendance-status-btn").forEach((btn) => btn.classList.remove("active"));
          const targetBtn = row.querySelector(`.attendance-status-btn[data-status="${status}"]`);
          if (targetBtn) targetBtn.classList.add("active");
        });
      }

      markAllPBtn.addEventListener("click", () => markAll("P"));
      markAllABtn.addEventListener("click", () => markAll("A"));
      markAllHBtn.addEventListener("click", () => markAll("H"));

      function buildAbsenteeMessage() {
        const dateStr = selectedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        const dayStr = selectedDate.toLocaleDateString("en-US", { weekday: "long" });

        const batchGroups = new Map();
        allStudents.forEach((student) => {
          if (student.isActive === false) return;
          const row = studentAttendanceList.querySelector(`tr[data-student-id="${escapeHtml(student.studentId)}"]`);
          if (!row) return;
          const activeBtn = row.querySelector(".attendance-status-btn.active");
          const status = activeBtn ? activeBtn.dataset.status : null;
          if (status !== "A") return;

          const batchName = (student.batch && student.batch.name) || "Unassigned";
          if (!batchGroups.has(batchName)) batchGroups.set(batchName, []);
          batchGroups.get(batchName).push(student.studentName);
        });

        let text = `${dateStr} - ${dayStr}\n`;
        if (batchGroups.size === 0) {
          text += `\nNo absentees today. All students present ✅`;
        } else {
          text += `\nFollowing students were absent today:\n`;
          batchGroups.forEach((names, batchName) => {
            text += `\n${batchName}\n`;
            names.forEach((name, i) => {
              text += `${i + 1}. ${name}\n`;
            });
          });
        }
        return text.trim();
      }

      const copyAttendanceBtn = document.getElementById("copy-attendance-btn");
      copyAttendanceBtn.addEventListener("click", async () => {
        const text = buildAbsenteeMessage();
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
          } else {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            document.execCommand("copy");
            document.body.removeChild(textarea);
          }
          showMessage("Absentee list copied! Paste it in WhatsApp.", "success");
        } catch (err) {
          console.error(err);
          showMessage("Could not copy to clipboard.", "error");
        }
      });

      saveAttendanceBtn.addEventListener("click", async () => {
        const dateKey = formatDateKey(selectedDate);
        const dailyRecords = [];

        saveAttendanceBtn.disabled = true;
        const originalText = saveAttendanceBtn.innerHTML;
        saveAttendanceBtn.innerHTML = `<span>Saving...</span>`;

        allStudents.forEach((student) => {
          // A deactivated student's row is hidden and was pre-set to Absent: never save that as a real Absent day.
          if (student.isActive === false) return;
          // Same ID can exist in two batches, so the row is found by ID and batch together.
          const row = studentAttendanceList.querySelector(
            `tr[data-student-id="${escapeHtml(student.studentId)}"][data-batch-id="${(student.batch && student.batch._id) || ""}"]`
          );
          if (!row) return;
          const selectedStatusBtn = row.querySelector(
            ".attendance-status-btn.active"
          );
          if (selectedStatusBtn) {
            dailyRecords.push({
              studentId: student.studentId,
              batch: student.batch ? student.batch._id : null,
              status: selectedStatusBtn.dataset.status,
            });
          }
        });

        try {
          const res = await fetch("/teacher/manage_attendance", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              date: dateKey,
              records: dailyRecords,
            }),
          });
          const data = await res.json();
          if (data.success) {
            savedAttendance[dateKey] = {};
            dailyRecords.forEach(
              (r) => (savedAttendance[dateKey][attendanceKey(r.studentId, r.batch)] = r.status)
            );
            showMessage("Attendance saved successfully!", "success");
            renderCalendar();
          } else {
            showMessage("Error saving attendance", "error");
          }
        } catch (err) {
          console.error(err);
          showMessage("Error saving attendance", "error");
        } finally {
          saveAttendanceBtn.disabled = false;
          saveAttendanceBtn.innerHTML = originalText;
        }
      });

      renderCalendar();
      renderAttendanceTable();
    });

    document.getElementById("defaulterForm").addEventListener("submit", function(e) {
      e.preventDefault();
      const month = document.getElementById("month").value;
      const year = document.getElementById("year").value;
      window.location.href = `/teacher/defaulters/${year}/${month}`;
    });
      
    document.getElementById('send-attendance-emails-btn').addEventListener('click', async function() {
      const btn = this;
      const monthSelect = document.getElementById("month");
      const monthName = monthSelect.dataset.name;
      const year = document.getElementById("year").value;
      if (!(await askConfirm(`Email the attendance report for ${monthName} ${year} to all students?`, 'Send emails'))) return;
      
      const originalText = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span>Sending...</span>`;

      try {
        // A big class is emailed in rounds: keep asking until the server says it is finished (nobody is emailed twice).
        let start = 0, data;
        for (;;) {
          const res = await fetch("/teacher/send_attendance_emails", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ month: monthName, year, start })
          });
          data = await res.json();
          if (!data.success || data.next === null || data.next === undefined) break;
          start = data.next;
          btn.innerHTML = `<span>Sending ${start} of ${data.total}...</span>`;
        }
        if (data.success) {
          showMessage(data.message, "success");
        } else {
          showMessage(data.message || "Failed to send emails", "error");
        }
      } catch(err) {
        showMessage("Failed to send emails", "error");
      } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    });
  