import Chart from 'chart.js/auto';
import { renderStatCard } from '../components/StatCard.js';
import { iconHtml } from '../components/icons.js';
import { deriveAnalytics } from '../services/feedback.service.js';

export function renderAnalyticsPage(container, { state }) {
  const { feedback, courses, teachers } = state;

  let rangePreset = 'all';
  let customFrom = '';
  let customTo = '';
  const chartInstances = [];

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Deep-dive trends, rating distributions, and department performance derived from live feedback records.</p>
      </div>
      <div class="page-actions">
        <select id="ana-range-preset" class="select" style="width:auto" aria-label="Date range filter">
          <option value="all">All Time</option>
          <option value="30">Last 30 Days</option>
          <option value="60">Last 60 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="custom">Custom Range</option>
        </select>
        <input type="date" id="ana-date-from" class="input" style="width:auto;display:none" aria-label="Start date" />
        <input type="date" id="ana-date-to" class="input" style="width:auto;display:none" aria-label="End date" />
      </div>
    </div>

    <section id="ana-stats-grid" class="stats-grid" aria-label="Analytics summary"></section>

    <section class="charts-grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Monthly Feedback Trends</h2>
            <p class="card-description">Submission volume and average rating per month</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="ana-trend-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rating Distribution</h2>
            <p class="card-description">Share of 1★ through 5★ evaluations</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="ana-dist-chart"></canvas></div>
        </div>
      </div>
    </section>

    <section class="charts-grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Course Performance</h2>
            <p class="card-description">Average rating by course code</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="ana-course-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Teacher Performance</h2>
            <p class="card-description">Average rating and feedback volume by instructor</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="ana-teacher-chart"></canvas></div>
        </div>
      </div>
    </section>
  `;

  const presetEl = container.querySelector('#ana-range-preset');
  const fromEl = container.querySelector('#ana-date-from');
  const toEl = container.querySelector('#ana-date-to');
  const statsGrid = container.querySelector('#ana-stats-grid');

  const destroyCharts = () => {
    while (chartInstances.length) {
      chartInstances.pop().destroy();
    }
  };

  const getFilteredFeedback = () => {
    if (rangePreset === 'all') return feedback;

    if (rangePreset === 'custom') {
      return feedback.filter((item) => {
        const ms = new Date(item.submittedAt).getTime();
        if (customFrom && ms < new Date(`${customFrom}T00:00:00Z`).getTime()) return false;
        if (customTo && ms > new Date(`${customTo}T23:59:59Z`).getTime()) return false;
        return true;
      });
    }

    const days = Number(rangePreset);
    const latestMs = feedback.reduce((max, f) => {
      const t = new Date(f.submittedAt).getTime();
      return t > max ? t : max;
    }, Date.now());
    const cutoff = latestMs - days * 24 * 60 * 60 * 1000;
    return feedback.filter((f) => new Date(f.submittedAt).getTime() >= cutoff);
  };

  const renderAnalyticsView = () => {
    destroyCharts();
    const scopedFeedback = getFilteredFeedback();
    const data = deriveAnalytics(scopedFeedback, courses, teachers);
    const positiveShare =
      data.totalFeedback > 0
        ? Math.round(((data.ratingCounts[3] + data.ratingCounts[4]) / data.totalFeedback) * 100)
        : 0;

    statsGrid.innerHTML = `
      ${renderStatCard({
        label: 'Total Feedback',
        value: String(data.totalFeedback),
        meta: 'In selected date range',
        iconHtml: iconHtml('message', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Average Rating',
        value: `${data.averageRating.toFixed(2)} / 5`,
        meta: `${positiveShare}% rated 4★ or 5★`,
        trend: positiveShare >= 70 ? 'Strong' : 'Mixed',
        trendType: positiveShare >= 70 ? 'positive' : 'warning',
        iconHtml: iconHtml('star', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Reviewed Submissions',
        value: String(data.reviewedCount),
        meta: `${data.pendingCount} awaiting review`,
        iconHtml: iconHtml('check', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Flagged Items',
        value: String(data.flaggedCount),
        meta: 'Low rating or escalated',
        trend: data.flaggedCount > 0 ? 'Action needed' : 'Clear',
        trendType: data.flaggedCount > 0 ? 'warning' : 'positive',
        iconHtml: iconHtml('alert', { size: 16 }),
      })}
    `;

    const gridColor = 'rgba(148, 163, 184, 0.18)';
    const tickColor = '#64748b';

    chartInstances.push(
      new Chart(container.querySelector('#ana-trend-chart'), {
        type: 'line',
        data: {
          labels: data.timeline.map((m) => m.label),
          datasets: [
            {
              label: 'Submissions',
              data: data.timeline.map((m) => m.count),
              borderColor: '#4f46e5',
              backgroundColor: 'rgba(79, 70, 229, 0.1)',
              fill: true,
              tension: 0.3,
              yAxisID: 'y',
            },
            {
              label: 'Avg Rating',
              data: data.timeline.map((m) => m.avgRating),
              borderColor: '#0d9488',
              borderDash: [4, 4],
              tension: 0.3,
              yAxisID: 'y1',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              type: 'linear',
              position: 'left',
              beginAtZero: true,
              ticks: { precision: 0, color: tickColor },
              grid: { color: gridColor },
            },
            y1: {
              type: 'linear',
              position: 'right',
              min: 0,
              max: 5,
              ticks: { color: tickColor },
              grid: { drawOnChartArea: false },
            },
            x: { ticks: { color: tickColor }, grid: { display: false } },
          },
        },
      })
    );

    chartInstances.push(
      new Chart(container.querySelector('#ana-dist-chart'), {
        type: 'doughnut',
        data: {
          labels: ['1 Star', '2 Stars', '3 Stars', '4 Stars', '5 Stars'],
          datasets: [
            {
              data: data.ratingCounts,
              backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#0d9488', '#4f46e5'],
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { color: tickColor, boxWidth: 12 } },
          },
        },
      })
    );

    chartInstances.push(
      new Chart(container.querySelector('#ana-course-chart'), {
        type: 'bar',
        data: {
          labels: data.courseStats.map((c) => c.code),
          datasets: [
            {
              label: 'Average Rating',
              data: data.courseStats.map((c) => c.averageRating),
              backgroundColor: '#4f46e5',
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { min: 0, max: 5, ticks: { color: tickColor }, grid: { color: gridColor } },
            x: { ticks: { color: tickColor }, grid: { display: false } },
          },
        },
      })
    );

    chartInstances.push(
      new Chart(container.querySelector('#ana-teacher-chart'), {
        type: 'bar',
        data: {
          labels: data.teacherStats.map((t) => t.name.replace(/^(Dr\.|Prof\.)\s+/, '')),
          datasets: [
            {
              label: 'Avg Rating',
              data: data.teacherStats.map((t) => t.averageRating),
              backgroundColor: '#0d9488',
              borderRadius: 4,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { min: 0, max: 5, ticks: { color: tickColor }, grid: { color: gridColor } },
            y: { ticks: { color: tickColor, font: { size: 11 } }, grid: { display: false } },
          },
        },
      })
    );
  };

  presetEl.addEventListener('change', () => {
    rangePreset = presetEl.value;
    const isCustom = rangePreset === 'custom';
    fromEl.style.display = isCustom ? 'inline-block' : 'none';
    toEl.style.display = isCustom ? 'inline-block' : 'none';
    renderAnalyticsView();
  });

  fromEl.addEventListener('change', () => {
    customFrom = fromEl.value;
    renderAnalyticsView();
  });

  toEl.addEventListener('change', () => {
    customTo = toEl.value;
    renderAnalyticsView();
  });

  renderAnalyticsView();

  return () => destroyCharts();
}
