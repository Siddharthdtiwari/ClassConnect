
    const attendanceEl = document.getElementById("attendance");
    const attendanceData = JSON.parse(attendanceEl.dataset.attendance);
    const calendarBody = document.getElementById("calendar-body");
    const monthYearEl = document.getElementById("month-year");
    const prevMonthBtn = document.getElementById("prev-month");
    const nextMonthBtn = document.getElementById("next-month");

    const attendancePercentageEl = document.getElementById("attendance-percentage");
    const totalClassesEl = document.getElementById("total-classes");
    const attendedClassesEl = document.getElementById("attended-classes");
    const absentClassesEl = document.getElementById("absent-classes");

    let currentDate = new Date();

    function updateStats() {
      const statuses = Object.values(attendanceData);
      const attended = statuses.filter((s) => s === "present").length;
      const absent = statuses.filter((s) => s === "absent").length;
      const total = attended + absent;
      const percentage = total > 0 ? Math.round((attended / total) * 100) : 0;

      totalClassesEl.textContent = total;
      attendedClassesEl.textContent = attended;
      absentClassesEl.textContent = absent;

      const circle = document.getElementById("attendance-progress");
      const radius = circle.r.baseVal.value;
      const circumference = 2 * Math.PI * radius;

      circle.style.strokeDasharray = circumference;
      circle.style.strokeDashoffset = circumference;

      // Use theme colors
      const colorRed = "#ff4d4d";
      const colorYellow = "#f59e0b";
      const colorLime = getComputedStyle(document.documentElement).getPropertyValue('--l').trim() || "#bde045";

      if (percentage <= 33) circle.style.stroke = colorRed;
      else if (percentage <= 66) circle.style.stroke = colorYellow;
      else circle.style.stroke = colorLime;

      let currentOffset = circumference;
      let currentPercent = 0;
      const targetOffset = circumference - (percentage / 100) * circumference;
      const frames = 60;
      const step = (circumference - targetOffset) / frames;

      const pctSpan = attendancePercentageEl.querySelector("span");

      function animate() {
        currentOffset -= step;
        currentPercent += percentage / frames;
        if (currentOffset < targetOffset) {
          currentOffset = targetOffset;
          currentPercent = percentage;
        }
        circle.style.strokeDashoffset = currentOffset;
        pctSpan.textContent = `${Math.round(percentage)}%`; // the real number shows at once; only the circle animates
        if (currentPercent < percentage) requestAnimationFrame(animate);
      }
      animate();
    }

    function renderCalendar() {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();

      monthYearEl.textContent = `${currentDate.toLocaleString("default", { month: "long" })} ${year}`;
      calendarBody.innerHTML = "";

      const firstDay = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      for (let i = 0; i < firstDay; i++)
        calendarBody.innerHTML += `<div></div>`;

      for (let day = 1; day <= daysInMonth; day++) {
        const dayEl = document.createElement("div");
        dayEl.textContent = day;
        dayEl.classList.add("calendar-day");

        const monthPadded = String(month + 1).padStart(2, "0");
        const dayPadded = String(day).padStart(2, "0");
        const dateKey = `${year}-${monthPadded}-${dayPadded}`;

        const status = attendanceData[dateKey];
        if (status) { dayEl.classList.add(`day-${status}`); dayEl.setAttribute('title', status); dayEl.setAttribute('aria-label', `${dateKey}, ${status}`); dayEl.dataset.mark = status === 'present' ? 'P' : status === 'absent' ? 'A' : 'H'; }

        const today = new Date();
        if (day === today.getDate() && month === today.getMonth() && year === today.getFullYear()) {
          dayEl.classList.add("day-today");
        }

        calendarBody.appendChild(dayEl);
      }

      updateStats();
    }

    prevMonthBtn.addEventListener("click", () => {
      currentDate.setMonth(currentDate.getMonth() - 1);
      renderCalendar();
    });

    nextMonthBtn.addEventListener("click", () => {
      currentDate.setMonth(currentDate.getMonth() + 1);
      renderCalendar();
    });

    renderCalendar();
  