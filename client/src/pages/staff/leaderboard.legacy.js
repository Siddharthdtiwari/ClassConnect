
    function switchLeaderboardTab() {
      const batchValue = document.getElementById('batchSelect').value;
      const testValue = document.getElementById('testSelect').value;
      const tabName = batchValue + '-' + testValue;

      document.querySelectorAll('.leaderboard-content').forEach(el => el.classList.add('hidden'));
      const target = document.getElementById('content-' + tabName);
      if(target) target.classList.remove('hidden');
    }

    // Narrows the Test dropdown to only tests conducted on the chosen day.
    // "Overall Points" isn't tied to any single test date, so it always stays visible.
    function filterTestsByDate() {
      const dateSelect = document.getElementById('dateSelect');
      const testSelect = document.getElementById('testSelect');
      const selectedDate = dateSelect.value;
      let activeOptionHidden = false;

      Array.from(testSelect.options).forEach(opt => {
        if (opt.value === 'overall') return;
        const matches = !selectedDate || opt.dataset.date === selectedDate;
        opt.hidden = !matches;
        if (opt.selected && !matches) activeOptionHidden = true;
      });

      if (activeOptionHidden) {
        testSelect.value = 'overall';
      }
      switchLeaderboardTab();
    }
  