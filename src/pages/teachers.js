import { bindTableSort, renderDataTable } from '../components/DataTable.js';
import { renderRatingCell } from '../components/feedbackModals.js';
import { iconHtml } from '../components/icons.js';
import { deriveAnalytics } from '../services/feedback.service.js';
import { escapeHtml } from '../utils/formatters.js';

export function renderTeachersPage(container, { state }) {
  const { feedback, courses, teachers, settings } = state;
  const { teacherStats } = deriveAnalytics(feedback, courses, teachers);
  const departments = [...new Set(teacherStats.map((t) => t.department))].sort();

  let searchQuery = '';
  let departmentFilter = 'all';
  let sortKey = 'name';
  let sortDir = 'ascending';

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Faculty directory with assigned courses, total feedback received, and average ratings.</p>
      </div>
    </div>

    <section class="card">
      <div class="toolbar">
        <div class="toolbar-group">
          <div class="search-field">
            ${iconHtml('search', { size: 15 })}
            <input
              type="search"
              id="tch-search"
              class="input"
              placeholder="Search instructor name or course…"
              aria-label="Search teachers"
            />
          </div>
        </div>
        <div class="toolbar-group">
          <select id="tch-dept-filter" class="select" style="width:auto" aria-label="Filter by department">
            <option value="all">All Departments</option>
            ${departments.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div id="tch-table-host"></div>
    </section>
  `;

  const tableHost = container.querySelector('#tch-table-host');
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const renderTable = () => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = teacherStats.filter((t) => {
      if (departmentFilter !== 'all' && t.department !== departmentFilter) return false;
      if (!q) return true;
      const courseMatch = t.handledCourses.some(
        (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
      );
      return (
        t.name.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        courseMatch
      );
    });

    filtered.sort((a, b) => {
      const factor = sortDir === 'ascending' ? 1 : -1;
      if (sortKey === 'feedbackCount' || sortKey === 'averageRating') {
        return factor * (a[sortKey] - b[sortKey]);
      }
      return factor * collator.compare(String(a[sortKey] || ''), String(b[sortKey] || ''));
    });

    tableHost.innerHTML = renderDataTable({
      id: 'teachers-table',
      caption: 'Faculty members and evaluation metrics',
      compact: settings?.preferences?.compactTables,
      sortKey,
      sortDir,
      rows: filtered,
      columns: [
        {
          key: 'name',
          label: 'Instructor',
          sortable: true,
          render: (r) => `
            <div>
              <strong>${escapeHtml(r.name)}</strong><br>
              <span class="muted" style="font-size:0.75rem">${escapeHtml(r.title)} · ${escapeHtml(r.email)}</span>
            </div>
          `,
        },
        {
          key: 'department',
          label: 'Department',
          sortable: true,
          render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.department)}</span>`,
        },
        {
          key: 'handledCourses',
          label: 'Courses Handled',
          render: (r) =>
            r.handledCourses.length > 0
              ? r.handledCourses
                  .map((c) => `<span class="badge badge-accent" style="margin:0.125rem">${escapeHtml(c.code)}</span>`)
                  .join('')
              : '<span class="muted">Unassigned</span>',
        },
        {
          key: 'feedbackCount',
          label: 'Total Feedback',
          sortable: true,
          render: (r) => `<strong>${r.feedbackCount}</strong>`,
        },
        {
          key: 'averageRating',
          label: 'Average Rating',
          sortable: true,
          render: (r) =>
            r.feedbackCount > 0 ? renderRatingCell(r.averageRating) : '<span class="muted">No ratings</span>',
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
  };

  container.querySelector('#tch-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTable();
  });

  container.querySelector('#tch-dept-filter').addEventListener('change', (e) => {
    departmentFilter = e.target.value;
    renderTable();
  });

  renderTable();
}
