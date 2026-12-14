import Chart from 'chart.js/auto';
import { renderStatCard } from '../components/StatCard.js';
import { bindTableSort, renderDataTable } from '../components/DataTable.js';
import {
  openDeleteFeedbackModal,
  openEditFeedbackModal,
  openFeedbackDetailsModal,
  renderRatingCell,
  renderStatusBadge,
} from '../components/feedbackModals.js';
import { iconHtml } from '../components/icons.js';
import { deriveAnalytics, enrichFeedback } from '../services/feedback.service.js';
import { escapeHtml, formatDate, truncateText } from '../utils/formatters.js';

export function renderDashboardPage(container, { state, navigate, refresh }) {
  const { feedback, courses, teachers, settings } = state;
  const analytics = deriveAnalytics(feedback, courses, teachers);
  const enriched = enrichFeedback(feedback, courses, teachers);

  let searchQuery = '';
  let ratingFilter = 'all';
  let statusFilter = 'all';
  let sortKey = 'submittedAt';
  let sortDir = 'descending';
  const chartInstances = [];

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Academic feedback performance across courses, faculty, and student submissions.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-dash-nav="analytics">
          ${iconHtml('analytics', { size: 15 })}
          <span>Full Analytics</span>
        </button>
        <button type="button" class="btn btn-primary" data-dash-nav="submit-feedback">
          ${iconHtml('plus', { size: 15 })}
          <span>Submit Feedback</span>
        </button>
      </div>
    </div>

    <section class="stats-grid" aria-label="Key metrics">
      ${renderStatCard({
        label: 'Total Feedback',
        value: String(analytics.totalFeedback),
        meta: `${analytics.reviewedCount} reviewed · ${analytics.pendingCount} pending`,
        trend: `${analytics.flaggedCount} flagged`,
        trendType: analytics.flaggedCount > 0 ? 'warning' : 'positive',
        iconHtml: iconHtml('message', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Average Rating',
        value: `${analytics.averageRating.toFixed(2)} / 5`,
        meta: 'Across all active courses',
        trend: analytics.averageRating >= 4 ? 'Healthy' : 'Needs Review',
        trendType: analytics.averageRating >= 4 ? 'positive' : 'warning',
        iconHtml: iconHtml('star', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Total Courses',
        value: String(analytics.totalCourses),
        meta: 'Fall 2026 active catalog',
        trend: '100% covered',
        trendType: 'neutral',
        iconHtml: iconHtml('book', { size: 16 }),
      })}
      ${renderStatCard({
        label: 'Total Teachers',
        value: String(analytics.totalTeachers),
        meta: 'Across 8 departments',
        trend: 'Active',
        trendType: 'neutral',
        iconHtml: iconHtml('users', { size: 16 }),
      })}
    </section>

    <section class="charts-grid-3" aria-label="Primary analytics charts">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Feedback Submissions Over Time</h2>
            <p class="card-description">Monthly submission volume</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="dash-timeline-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Rating Distribution</h2>
            <p class="card-description">Breakdown from 1 to 5 stars</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="dash-rating-chart"></canvas></div>
        </div>
      </div>
    </section>

    <section class="charts-grid-2" aria-label="Course and teacher analytics">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Course-wise Feedback</h2>
            <p class="card-description">Submission count per course</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="dash-course-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Teacher-wise Average Ratings</h2>
            <p class="card-description">Mean rating by instructor</p>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="dash-teacher-chart"></canvas></div>
        </div>
      </div>
    </section>

    <section class="card" aria-label="Recent feedback">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Feedback</h2>
          <p class="card-description">Latest student submissions with quick search and review actions</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="feedback">
          View all feedback →
        </button>
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-field">
            ${iconHtml('search', { size: 15 })}
            <input
              type="search"
              id="dash-search-input"
              class="input"
              placeholder="Search student ID, course, teacher…"
              aria-label="Search recent feedback"
            />
          </div>
        </div>
        <div class="toolbar-group">
          <select id="dash-rating-filter" class="select" style="width:auto" aria-label="Filter by rating">
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
          <select id="dash-status-filter" class="select" style="width:auto" aria-label="Filter by status">
            <option value="all">All Statuses</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Pending">Pending</option>
            <option value="Flagged">Flagged</option>
          </select>
        </div>
      </div>

      <div id="dash-recent-table"></div>
    </section>
  `;

  container.querySelectorAll('[data-dash-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.dashNav));
  });

  // Render Charts
  const gridColor = 'rgba(148, 163, 184, 0.18)';
  const tickColor = '#64748b';

  const timelineCtx = container.querySelector('#dash-timeline-chart');
  if (timelineCtx) {
    chartInstances.push(
      new Chart(timelineCtx, {
        type: 'line',
        data: {
          labels: analytics.timeline.map((m) => m.label),
          datasets: [
            {
              label: 'Submissions',
              data: analytics.timeline.map((m) => m.count),
              borderColor: '#4f46e5',
              backgroundColor: 'rgba(79, 70, 229, 0.1)',
              fill: true,
              tension: 0.3,
              borderWidth: 2,
              pointRadius: 3.5,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor } },
            x: { ticks: { color: tickColor }, grid: { display: false } },
          },
        },
      })
    );
  }

  const ratingCtx = container.querySelector('#dash-rating-chart');
  if (ratingCtx) {
    chartInstances.push(
      new Chart(ratingCtx, {
        type: 'bar',
        data: {
          labels: ['1 ★', '2 ★', '3 ★', '4 ★', '5 ★'],
          datasets: [
            {
              label: 'Count',
              data: analytics.ratingCounts,
              backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#0d9488', '#4f46e5'],
              borderRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor } },
            x: { ticks: { color: tickColor }, grid: { display: false } },
          },
        },
      })
    );
  }

  const courseCtx = container.querySelector('#dash-course-chart');
  if (courseCtx) {
    chartInstances.push(
      new Chart(courseCtx, {
        type: 'bar',
        data: {
          labels: analytics.courseStats.map((c) => c.code),
          datasets: [
            {
              label: 'Submissions',
              data: analytics.courseStats.map((c) => c.feedbackCount),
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
            y: { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor } },
            x: { ticks: { color: tickColor }, grid: { display: false } },
          },
        },
      })
    );
  }

  const teacherCtx = container.querySelector('#dash-teacher-chart');
  if (teacherCtx) {
    const topTeachers = [...analytics.teacherStats].sort((a, b) => b.averageRating - a.averageRating);
    chartInstances.push(
      new Chart(teacherCtx, {
        type: 'bar',
        data: {
          labels: topTeachers.map((t) => t.name.replace(/^(Dr\.|Prof\.)\s+/, '')),
          datasets: [
            {
              label: 'Avg Rating',
              data: topTeachers.map((t) => t.averageRating),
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
  }

  const tableHost = container.querySelector('#dash-recent-table');
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const renderRecentTable = () => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = enriched.filter((item) => {
      if (ratingFilter !== 'all' && String(item.rating) !== ratingFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.studentId.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.courseName.toLowerCase().includes(q) ||
        item.teacherName.toLowerCase().includes(q) ||
        item.comment.toLowerCase().includes(q)
      );
    });

    filtered.sort((a, b) => {
      const factor = sortDir === 'ascending' ? 1 : -1;
      if (sortKey === 'rating') return factor * (a.rating - b.rating);
      if (sortKey === 'submittedAt') {
        return factor * (new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());
      }
      return factor * collator.compare(String(a[sortKey] || ''), String(b[sortKey] || ''));
    });

    const visibleRows = filtered.slice(0, 8);

    tableHost.innerHTML = renderDataTable({
      id: 'dash-table',
      caption: 'Recent student feedback submissions',
      compact: settings?.preferences?.compactTables,
      sortKey,
      sortDir,
      rows: visibleRows,
      columns: [
        {
          key: 'studentId',
          label: 'Student ID',
          sortable: true,
          render: (r) => `<span class="mono">${escapeHtml(r.studentId)}</span>`,
        },
        {
          key: 'courseCode',
          label: 'Course',
          sortable: true,
          render: (r) => `<strong>${escapeHtml(r.courseCode)}</strong><br><span class="muted" style="font-size:0.75rem">${escapeHtml(r.courseName)}</span>`,
        },
        { key: 'teacherName', label: 'Teacher', sortable: true },
        {
          key: 'rating',
          label: 'Rating',
          sortable: true,
          render: (r) => renderRatingCell(r.rating),
        },
        {
          key: 'comment',
          label: 'Comment',
          render: (r) => `<span title="${escapeHtml(r.comment)}">${escapeHtml(truncateText(r.comment, 60))}</span>`,
        },
        {
          key: 'submittedAt',
          label: 'Date',
          sortable: true,
          render: (r) => escapeHtml(formatDate(r.submittedAt)),
        },
        {
          key: 'status',
          label: 'Status',
          sortable: true,
          render: (r) => renderStatusBadge(r.status),
        },
        {
          key: 'actions',
          label: 'Actions',
          align: 'right',
          render: (r) => `
            <div class="table-actions">
              <button type="button" class="btn btn-ghost btn-icon" data-action="view" data-id="${escapeHtml(r.id)}" aria-label="View feedback details">
                ${iconHtml('eye', { size: 15 })}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" data-action="edit" data-id="${escapeHtml(r.id)}" aria-label="Edit feedback">
                ${iconHtml('pencil', { size: 15 })}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" data-action="delete" data-id="${escapeHtml(r.id)}" aria-label="Delete feedback">
                ${iconHtml('trash', { size: 15 })}
              </button>
            </div>
          `,
        },
      ],
    });

    bindTableSort(tableHost, (key) => {
      if (sortKey === key) {
        sortDir = sortDir === 'ascending' ? 'descending' : 'ascending';
      } else {
        sortKey = key;
        sortDir = 'ascending';
      }
      renderRecentTable();
    });

    tableHost.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = enriched.find((x) => x.id === btn.dataset.id);
        if (!item) return;
        const action = btn.dataset.action;
        if (action === 'view') openFeedbackDetailsModal(item);
        if (action === 'edit') openEditFeedbackModal(item, { courses, teachers, onSaved: refresh });
        if (action === 'delete') openDeleteFeedbackModal(item, { onDeleted: refresh });
      });
    });
  };

  container.querySelector('#dash-search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderRecentTable();
  });

  container.querySelector('#dash-rating-filter').addEventListener('change', (e) => {
    ratingFilter = e.target.value;
    renderRecentTable();
  });

  container.querySelector('#dash-status-filter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    renderRecentTable();
  });

  renderRecentTable();

  return () => {
    chartInstances.forEach((c) => c.destroy());
  };
}
