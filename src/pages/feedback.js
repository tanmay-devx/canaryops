import { bindTableSort, renderDataTable } from '../components/DataTable.js';
import { renderPagination } from '../components/Pagination.js';
import {
  openDeleteFeedbackModal,
  openEditFeedbackModal,
  openFeedbackDetailsModal,
  renderRatingCell,
  renderStatusBadge,
} from '../components/feedbackModals.js';
import { iconHtml } from '../components/icons.js';
import { enrichFeedback } from '../services/feedback.service.js';
import { escapeHtml, formatDate, truncateText } from '../utils/formatters.js';

export function renderFeedbackPage(container, { state, navigate, refresh }) {
  const { feedback, courses, teachers, settings } = state;
  const enriched = enrichFeedback(feedback, courses, teachers);

  let studentSearch = '';
  let courseSearch = '';
  let ratingFilter = 'all';
  let statusFilter = 'all';
  let dateFrom = '';
  let dateTo = '';
  let sortKey = 'submittedAt';
  let sortDir = 'descending';
  let currentPage = 1;
  const pageSize = Number(settings?.preferences?.defaultPageSize) || 8;

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Search, filter, inspect, edit, and moderate all student feedback submissions.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" id="fb-clear-filters">Clear Filters</button>
        <button type="button" class="btn btn-primary" data-fb-nav="submit-feedback">
          ${iconHtml('plus', { size: 15 })}
          <span>New Feedback</span>
        </button>
      </div>
    </div>

    <section class="card">
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-field">
            ${iconHtml('search', { size: 15 })}
            <input
              type="search"
              id="fb-student-search"
              class="input"
              placeholder="Search Student ID (e.g. STU-2024)…"
              aria-label="Search by student ID"
            />
          </div>
          <div class="search-field">
            ${iconHtml('book', { size: 15 })}
            <input
              type="search"
              id="fb-course-search"
              class="input"
              placeholder="Search course code or name…"
              aria-label="Search by course"
            />
          </div>
        </div>

        <div class="toolbar-group">
          <select id="fb-rating-filter" class="select" style="width:auto" aria-label="Filter by rating">
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>

          <select id="fb-status-filter" class="select" style="width:auto" aria-label="Filter by status">
            <option value="all">All Statuses</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Pending">Pending</option>
            <option value="Flagged">Flagged</option>
          </select>

          <input type="date" id="fb-date-from" class="input" style="width:auto" aria-label="From date" title="From date" />
          <input type="date" id="fb-date-to" class="input" style="width:auto" aria-label="To date" title="To date" />
        </div>
      </div>

      <div id="fb-table-host"></div>
      <div id="fb-pagination-host"></div>
    </section>
  `;

  container.querySelector('[data-fb-nav="submit-feedback"]').addEventListener('click', () => {
    navigate('submit-feedback');
  });

  const tableHost = container.querySelector('#fb-table-host');
  const paginationHost = container.querySelector('#fb-pagination-host');
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const renderTable = () => {
    const sQ = studentSearch.trim().toLowerCase();
    const cQ = courseSearch.trim().toLowerCase();

    const filtered = enriched.filter((item) => {
      if (sQ && !item.studentId.toLowerCase().includes(sQ)) return false;
      if (
        cQ &&
        !item.courseCode.toLowerCase().includes(cQ) &&
        !item.courseName.toLowerCase().includes(cQ)
      ) {
        return false;
      }
      if (ratingFilter !== 'all' && String(item.rating) !== ratingFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;

      if (dateFrom) {
        const fromMs = new Date(`${dateFrom}T00:00:00Z`).getTime();
        if (new Date(item.submittedAt).getTime() < fromMs) return false;
      }
      if (dateTo) {
        const toMs = new Date(`${dateTo}T23:59:59Z`).getTime();
        if (new Date(item.submittedAt).getTime() > toMs) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const factor = sortDir === 'ascending' ? 1 : -1;
      if (sortKey === 'rating') return factor * (a.rating - b.rating);
      if (sortKey === 'submittedAt') {
        return factor * (new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());
      }
      return factor * collator.compare(String(a[sortKey] || ''), String(b[sortKey] || ''));
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * pageSize;
    const pageRows = filtered.slice(startIdx, startIdx + pageSize);

    tableHost.innerHTML = renderDataTable({
      id: 'feedback-management-table',
      caption: 'All student feedback submissions',
      compact: settings?.preferences?.compactTables,
      sortKey,
      sortDir,
      rows: pageRows,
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
          render: (r) =>
            `<strong>${escapeHtml(r.courseCode)}</strong><br><span class="muted" style="font-size:0.75rem">${escapeHtml(
              r.courseName
            )}</span>`,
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
          render: (r) =>
            `<span title="${escapeHtml(r.comment)}">${escapeHtml(truncateText(r.comment, 58))}</span>`,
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
              <button type="button" class="btn btn-ghost btn-icon" data-action="view" data-id="${escapeHtml(
                r.id
              )}" aria-label="View details">
                ${iconHtml('eye', { size: 15 })}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" data-action="edit" data-id="${escapeHtml(
                r.id
              )}" aria-label="Edit feedback">
                ${iconHtml('pencil', { size: 15 })}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" data-action="delete" data-id="${escapeHtml(
                r.id
              )}" aria-label="Delete feedback">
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
      renderTable();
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

    paginationHost.innerHTML = '';
    paginationHost.appendChild(
      renderPagination({
        totalItems: filtered.length,
        currentPage,
        pageSize,
        onPageChange: (nextPage) => {
          currentPage = nextPage;
          renderTable();
        },
      })
    );
  };

  container.querySelector('#fb-student-search').addEventListener('input', (e) => {
    studentSearch = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-course-search').addEventListener('input', (e) => {
    courseSearch = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-rating-filter').addEventListener('change', (e) => {
    ratingFilter = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-status-filter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-date-from').addEventListener('change', (e) => {
    dateFrom = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-date-to').addEventListener('change', (e) => {
    dateTo = e.target.value;
    currentPage = 1;
    renderTable();
  });

  container.querySelector('#fb-clear-filters').addEventListener('click', () => {
    studentSearch = '';
    courseSearch = '';
    ratingFilter = 'all';
    statusFilter = 'all';
    dateFrom = '';
    dateTo = '';
    currentPage = 1;

    container.querySelector('#fb-student-search').value = '';
    container.querySelector('#fb-course-search').value = '';
    container.querySelector('#fb-rating-filter').value = 'all';
    container.querySelector('#fb-status-filter').value = 'all';
    container.querySelector('#fb-date-from').value = '';
    container.querySelector('#fb-date-to').value = '';
    renderTable();
  });

  renderTable();
}
