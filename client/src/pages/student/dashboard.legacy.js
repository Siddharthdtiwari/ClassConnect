
    const dataWrapper = document.getElementById("chart-data-wrapper");
    const chartDataObject = JSON.parse(dataWrapper.dataset.chartData);

    const scoreLabels = chartDataObject.labels;
    const scoreData = chartDataObject.data;

    // Use theme primary color
    const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--p').trim() || "#7c3aed";

    if (scoreData.length > 0) {
      // Axis text follows the theme (it was fixed dark grey, which disappeared in dark mode).
      const tickColor = (getComputedStyle(document.documentElement).getPropertyValue('--fdd') || '').trim() || 'rgba(12, 12, 12, 0.6)';
      new Chart(document.getElementById("scoreChart"), {
        type: "line",
        data: {
          labels: scoreLabels,
          datasets: [{
            label: "Score Percentage",
            data: scoreData,
            borderColor: primaryColor,
            backgroundColor: "rgba(124, 58, 237, 0.15)",
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            pointBackgroundColor: primaryColor,
            pointBorderColor: "#fff",
            pointBorderWidth: 2,
            pointRadius: 5,
            pointHoverRadius: 8,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: false,
            },
            tooltip: {
              backgroundColor: 'rgba(5, 5, 10, 0.9)',
              titleFont: {
                family: 'Space Mono',
                size: 11
              },
              bodyFont: {
                family: 'Inter',
                size: 13,
                weight: 'bold'
              },
              padding: 12,
              cornerRadius: 8
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              max: 100,
              grid: {
                color: "rgba(124, 58, 237, 0.05)",
                borderDash: [5, 5]
              },
              ticks: {
                font: {
                  family: 'Space Mono',
                  size: 10
                },
                color: tickColor
              }
            },
            x: {
              grid: {
                display: false,
              },
              ticks: {
                display: scoreLabels.length > 1,
                font: {
                  family: 'Space Mono',
                  size: 10
                },
                color: tickColor
              },
            },
          },
          layout: {
            padding: {
              top: 10,
              bottom: 10,
            },
          },
        },
      });
    }
  