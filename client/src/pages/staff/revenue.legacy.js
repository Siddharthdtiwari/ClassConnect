          const dataContainer = document.getElementById('chart-data-container');

          const standardStatsKeys = JSON.parse(dataContainer.dataset.standardKeys);
          const standardStatsTotals = JSON.parse(dataContainer.dataset.standardTotals);

          const chartMonths = JSON.parse(dataContainer.dataset.chartMonths);
          const chartMonthlyRevenue = JSON.parse(dataContainer.dataset.monthlyRevenue);

          const methodStatsKeys = JSON.parse(dataContainer.dataset.methodKeys);
          const methodStatsValues = JSON.parse(dataContainer.dataset.methodValues);

          // Dark/Light Theme Aware Colors
          const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
          const primaryColor = 'rgb(124, 58, 237)';
          const accentColor = 'rgb(163, 230, 53)'; 
          const successColor = 'rgb(52, 211, 153)'; 
          const warningColor = 'rgb(245, 158, 11)'; 
          const neutralColor = 'rgb(148, 163, 184)'; 
          
          const gridLineColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)';
          const labelColor = isDark ? 'rgb(156, 163, 175)' : 'rgb(75, 85, 99)';

          new Chart(document.getElementById('classRevenueChart'), {
            type: 'bar',
            data: {
              labels: standardStatsKeys,
              datasets: [{
                label: 'Revenue (₹)',
                data: standardStatsTotals,
                backgroundColor: [
                  primaryColor, accentColor, successColor, warningColor, neutralColor
                ],
                borderRadius: 8
              }]
            },
            options: {
              responsive: true,
              plugins: {
                legend: { display: false }
              },
              scales: {
                y: {
                  beginAtZero: true,
                  grid: { color: gridLineColor },
                  ticks: { color: labelColor }
                },
                x: {
                  grid: { display: false },
                  ticks: { color: labelColor }
                }
              }
            }
          });

          new Chart(document.getElementById('methodChart'), {
            type: 'doughnut',
            data: {
              labels: methodStatsKeys,
              datasets: [{
                data: methodStatsValues,
                backgroundColor: [primaryColor, accentColor, successColor, warningColor],
                borderWidth: 0,
                hoverOffset: 6
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '72%',
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    label: function(context) {
                      let label = context.label || '';
                      const total = context.dataset.data.reduce((a, b) => a + b, 0);
                      const currentValue = context.parsed;
                      const percentage = total > 0 ? ((currentValue / total) * 100).toFixed(1) + '%' : '0%';
                      return label + ': ' + percentage;
                    }
                  }
                }
              }
            }
          });

          // In the running year the line stops at this month instead of falling to 0 for months that have not come yet.
          let lastMonthIdx = chartMonths.length - 1;
          if (dataContainer.dataset.isCurrentYear === 'true') {
            const nowIdx = chartMonths.indexOf(new Date().toLocaleString('en-US', { month: 'long', timeZone: 'Asia/Kolkata' }));
            if (nowIdx >= 0) lastMonthIdx = nowIdx;
          }
          new Chart(document.getElementById('monthlyChart'), {
            type: 'line',
            data: {
              labels: chartMonths,
              datasets: [{
                label: 'Revenue (₹)',
                data: chartMonths.map((m, i) => (i > lastMonthIdx ? null : (chartMonthlyRevenue[m] || 0))),
                borderColor: primaryColor,
                backgroundColor: 'rgba(124, 58, 237, 0.08)',
                tension: 0.38,
                fill: true,
                pointBackgroundColor: primaryColor,
                pointRadius: 4,
                pointHoverRadius: 6,
                borderWidth: 3
              }]
            },
            options: {
              responsive: true,
              plugins: {
                legend: { display: false }
              },
              scales: {
                y: {
                  beginAtZero: true,
                  grid: { color: gridLineColor },
                  ticks: { color: labelColor }
                },
                x: {
                  grid: { display: false },
                  ticks: { color: labelColor }
                }
              }
            }
          });
        