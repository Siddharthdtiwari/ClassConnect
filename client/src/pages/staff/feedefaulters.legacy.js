          // Single Table Print Button
          document.querySelectorAll('.print-btn').forEach(btn => {
            btn.addEventListener('click', function() {
              const block = this.closest('.printable-block');
              const titleEl = block.querySelector('[data-print-title]');
              const titleText = titleEl ? titleEl.getAttribute('data-print-title') : 'FEE DEFAULTERS';

              let filterType = '';
              let filterValue = '';

              const classHeader = block.querySelector('.class-header');
              const monthBadge = block.querySelector('.month-badge');

              if (classHeader) {
                filterType = 'batch';
                filterValue = classHeader.textContent.trim();
              } else if (monthBadge) {
                filterType = 'month';
                filterValue = monthBadge.textContent.trim();
              }

              const url = `/teacher/fee_defaulters/download?year=<%= selectedYearStr %>&type=${filterType}&value=${encodeURIComponent(filterValue)}&title=${encodeURIComponent(titleText)}`;
              window.open(url, '_blank');
            });
          });


      // Fee Reminder Email API Call
      window.sendFeeReminder = async function(btn, studentId, studentName, email, month, balance) {
        const originalText = btn.querySelector('span').innerText;
        btn.querySelector('span').innerText = 'Sending...';
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');

        try {
          const response = await fetch('/teacher/fee_defaulters/remind', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ studentId, studentName, email, month, balance })
          });

          const result = await response.json();
          if (result.success) {
            btn.querySelector('span').innerText = 'Sent!';
            btn.classList.remove('bg-[#4b2d84]', 'hover:bg-purple-800');
            btn.classList.add('bg-green-600', 'hover:bg-green-700');
            setTimeout(() => {
              btn.querySelector('span').innerText = originalText;
              btn.classList.add('bg-[#4b2d84]', 'hover:bg-purple-800');
              btn.classList.remove('bg-green-600', 'hover:bg-green-700', 'opacity-50', 'cursor-not-allowed');
              btn.disabled = false;
            }, 3000);
          } else {
            alert('Failed to send email: ' + (result.message || 'Unknown error'));
            throw new Error('Failed');
          }
        } catch (error) {
          console.error(error);
          btn.querySelector('span').innerText = 'Failed';
          btn.classList.remove('bg-[#4b2d84]', 'hover:bg-purple-800');
          btn.classList.add('bg-red-600', 'hover:bg-red-700');
          setTimeout(() => {
            btn.querySelector('span').innerText = originalText;
            btn.classList.add('bg-[#4b2d84]', 'hover:bg-purple-800');
            btn.classList.remove('bg-red-600', 'hover:bg-red-700', 'opacity-50', 'cursor-not-allowed');
            btn.disabled = false;
          }, 3000);
        }
      };
    
          // Entire Section Print Button
          document.querySelectorAll('.print-section-btn').forEach(btn => {
            btn.addEventListener('click', function() {
              const section = this.closest('.printable-section');
              const sectionId = section.id;
              const sectionTitle = section.getAttribute('data-print-title') || 'SECTION REPORT';

              let filterType = sectionId === 'class-section' ? 'allBatches' : 'allMonths';

              const url = `/teacher/fee_defaulters/download?year=<%= selectedYearStr %>&type=${filterType}&title=${encodeURIComponent(sectionTitle)}`;
              window.open(url, '_blank');
            });
          });
        