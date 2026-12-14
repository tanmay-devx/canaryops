import { bindTableSort, renderDataTable } from '../components/DataTable.js';
import { openConfirmModal, openModal } from '../components/Modal.js';
import { showToast } from '../components/Toast.js';
import { renderRatingCell } from '../components/feedbackModals.js';
import { iconHtml } from '../components/icons.js';
import { deriveAnalytics, feedbackService } from '../services/feedback.service.js';
import { escapeHtml } from '../utils/formatters.js';
import { validateCoursePayload } from '../utils/validators.js';

export function renderCoursesPage(container, { state, refresh }) {
  const { feedback, courses, teachers, settings } = state;
  const { courseStats } = deriveAnalytics(feedback, courses, teachers);
  const departments = [...new Set(courseStats.map((c) => c.department))].sort();

  let searchQuery = '';
  let departmentFilter = 'all';
  let sortKey = 'code';
  let sortDir = 'ascending';

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Manage university courses and monitor feedback volume and average ratings per course.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="crs-add-btn">
          ${iconHtml('plus', { size: 15 })}
          <span>Add Course</span>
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
              id="crs-search"
              class="input"
              placeholder="Search course code or name…"
              aria-label="Search courses"
            />
          </div>
        </div>
        <div class="toolbar-group">
          <select id="crs-dept-filter" class="select" style="width:auto" aria-label="Filter by department">
            <option value="all">All Departments</option>
            ${departments.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="crs-table-host"></div>
    </section>
  `;

  const openCourseFormModal = (existingCourse = null) => {
    const isEdit = Boolean(existingCourse);
    openModal({
      title: isEdit ? `Edit Course · ${existingCourse.code}` : 'Add New Course',
      bodyHtml: `
        <form id="cv-course-form" class="form-grid" novalidate>
          <div class="form-field">
            <label class="form-label" for="crs-code">Course Code <span class="required-mark">*</span></label>
            <input id="crs-code" name="code" class="input" placeholder="CS-405" value="${escapeHtml(
              existingCourse?.code || ''
            )}" required />
            <span class="field-error" data-error-for="code"></span>
          </div>
          <div class="form-field">
            <label class="form-label" for="crs-credits">Credits</label>
            <input id="crs-credits" name="credits" type="number" min="1" max="6" class="input" value="${escapeHtml(
              existingCourse?.credits ?? 3
            )}" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="crs-name">Course Name <span class="required-mark">*</span></label>
            <input id="crs-name" name="name" class="input" placeholder="Cloud Native Architecture" value="${escapeHtml(
              existingCourse?.name || ''
            )}" required />
            <span class="field-error" data-error-for="name"></span>
          </div>
          <div class="form-field full">
            <label class="form-label" for="crs-dept">Department <span class="required-mark">*</span></label>
            <input id="crs-dept" name="department" class="input" placeholder="Computer Science" value="${escapeHtml(
              existingCourse?.department || ''
            )}" required />
            <span class="field-error" data-error-for="department"></span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="submit" form="cv-course-form" class="btn btn-primary" id="crs-save-btn">
          ${isEdit ? 'Save Changes' : 'Create Course'}
        </button>
      `,
      onMount: (dialog, close) => {
        const form = dialog.querySelector('#cv-course-form');
        const saveBtn = dialog.querySelector('#crs-save-btn');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const payload = {
            code: fd.get('code'),
            name: fd.get('name'),
            department: fd.get('department'),
            credits: fd.get('credits'),
          };
          form.querySelectorAll('[data-error-for]').forEach((el) => {
            el.textContent = '';
          });

          const { valid, errors } = validateCoursePayload(payload);
          if (!valid) {
            Object.entries(errors).forEach(([k, v]) => {
              const errEl = form.querySelector(`[data-error-for="${k}"]`);
              if (errEl) errEl.textContent = v;
            });
            return;
          }

          saveBtn.disabled = true;
          try {
            if (isEdit) {
              await feedbackService.updateCourse(existingCourse.id, payload);
              showToast({ title: 'Course updated', message: `${payload.code.toUpperCase()} saved.`, variant: 'success' });
            } else {
              await feedbackService.createCourse(payload);
              showToast({ title: 'Course created', message: `${payload.code.toUpperCase()} added to catalog.`, variant: 'success' });
            }
            close();
            await refresh();
          } catch (err) {
            showToast({ title: 'Error', message: err.message, variant: 'error' });
            saveBtn.disabled = false;
          }
        });
      },
    });
  };

  const tableHost = container.querySelector('#crs-table-host');
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  const renderTable = () => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = courseStats.filter((c) => {
      if (departmentFilter !== 'all' && c.department !== departmentFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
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
      id: 'courses-table',
      caption: 'University courses and feedback metrics',
      compact: settings?.preferences?.compactTables,
      sortKey,
      sortDir,
      rows: filtered,
      columns: [
        {
          key: 'code',
          label: 'Code',
          sortable: true,
          render: (r) => `<span class="mono"><strong>${escapeHtml(r.code)}</strong></span>`,
        },
        { key: 'name', label: 'Course Name', sortable: true },
        {
          key: 'department',
          label: 'Department',
          sortable: true,
          render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.department)}</span>`,
        },
        {
          key: 'feedbackCount',
          label: 'Submissions',
          sortable: true,
          render: (r) => `<strong>${r.feedbackCount}</strong>`,
        },
        {
          key: 'averageRating',
          label: 'Avg Rating',
          sortable: true,
          render: (r) => (r.feedbackCount > 0 ? renderRatingCell(r.averageRating) : '<span class="muted">No ratings</span>'),
        },
        {
          key: 'actions',
          label: 'Actions',
          align: 'right',
          render: (r) => `
            <div class="table-actions">
              <button type="button" class="btn btn-ghost btn-icon" data-crs-edit="${escapeHtml(r.id)}" aria-label="Edit course">
                ${iconHtml('pencil', { size: 15 })}
              </button>
              <button type="button" class="btn btn-ghost btn-icon" data-crs-del="${escapeHtml(r.id)}" aria-label="Delete course">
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

    tableHost.querySelectorAll('[data-crs-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = courseStats.find((c) => c.id === btn.dataset.crsEdit);
        if (target) openCourseFormModal(target);
      });
    });

    tableHost.querySelectorAll('[data-crs-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = courseStats.find((c) => c.id === btn.dataset.crsDel);
        if (!target) return;
        openConfirmModal({
          title: 'Delete Course',
          message: `Remove ${target.code} (${target.name}) from the course catalog?`,
          confirmLabel: 'Delete Course',
          onConfirm: async () => {
            await feedbackService.deleteCourse(target.id);
            showToast({ title: 'Course removed', message: `${target.code} deleted.`, variant: 'success' });
            await refresh();
          },
        });
      });
    });
  };

  container.querySelector('#crs-add-btn').addEventListener('click', () => openCourseFormModal());
  container.querySelector('#crs-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTable();
  });
  container.querySelector('#crs-dept-filter').addEventListener('change', (e) => {
    departmentFilter = e.target.value;
    renderTable();
  });

  renderTable();
}
