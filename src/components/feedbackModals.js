import { openConfirmModal, openModal } from './Modal.js';
import { createStarRating } from './StarRating.js';
import { showToast } from './Toast.js';
import { iconHtml } from './icons.js';
import { feedbackService } from '../services/feedback.service.js';
import { escapeHtml, formatDateTime } from '../utils/formatters.js';
import { validateFeedbackPayload } from '../utils/validators.js';

export function renderStatusBadge(status) {
  const map = {
    Reviewed: 'badge-success',
    Pending: 'badge-warning',
    Flagged: 'badge-danger',
  };
  const cls = map[status] || 'badge-neutral';
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

export function renderRatingCell(rating) {
  return `
    <span class="rating-pill">
      ${iconHtml('star', { size: 14, className: 'rating-star-filled' })}
      <span>${Number(rating).toFixed(1)}</span>
    </span>
  `;
}

export function openFeedbackDetailsModal(item) {
  openModal({
    title: `Feedback · ${item.studentId}`,
    bodyHtml: `
      <div class="detail-grid">
        <div>
          <span class="detail-item-label">Student ID</span>
          <span class="detail-item-value mono">${escapeHtml(item.studentId)}</span>
        </div>
        <div>
          <span class="detail-item-label">Submitted</span>
          <span class="detail-item-value">${escapeHtml(formatDateTime(item.submittedAt))}</span>
        </div>
        <div>
          <span class="detail-item-label">Course</span>
          <span class="detail-item-value">${escapeHtml(item.courseCode)} — ${escapeHtml(item.courseName)}</span>
        </div>
        <div>
          <span class="detail-item-label">Teacher</span>
          <span class="detail-item-value">${escapeHtml(item.teacherName)}</span>
        </div>
        <div>
          <span class="detail-item-label">Rating</span>
          <span class="detail-item-value">${renderRatingCell(item.rating)}</span>
        </div>
        <div>
          <span class="detail-item-label">Status</span>
          <span class="detail-item-value">${renderStatusBadge(item.status)}</span>
        </div>
      </div>
      <div>
        <span class="detail-item-label">Student Comment</span>
        <div class="detail-comment-box">${escapeHtml(item.comment)}</div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-modal-close autofocus>Close</button>
    `,
  });
}

export function openEditFeedbackModal(item, { courses, teachers, onSaved }) {
  let starControl = null;

  openModal({
    title: `Edit Feedback · ${item.studentId}`,
    bodyHtml: `
      <form id="cv-edit-feedback-form" class="form-grid" novalidate>
        <div class="form-field">
          <label class="form-label" for="edit-student-id">Student ID <span class="required-mark">*</span></label>
          <input id="edit-student-id" name="studentId" class="input" value="${escapeHtml(item.studentId)}" required />
          <span class="field-error" data-error-for="studentId"></span>
        </div>
        <div class="form-field">
          <label class="form-label" for="edit-status">Status</label>
          <select id="edit-status" name="status" class="select">
            <option value="Reviewed" ${item.status === 'Reviewed' ? 'selected' : ''}>Reviewed</option>
            <option value="Pending" ${item.status === 'Pending' ? 'selected' : ''}>Pending</option>
            <option value="Flagged" ${item.status === 'Flagged' ? 'selected' : ''}>Flagged</option>
          </select>
        </div>
        <div class="form-field">
          <label class="form-label" for="edit-course-id">Course <span class="required-mark">*</span></label>
          <select id="edit-course-id" name="courseId" class="select" required>
            ${courses
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${c.id === item.courseId ? 'selected' : ''}>${escapeHtml(
                    c.code
                  )} — ${escapeHtml(c.name)}</option>`
              )
              .join('')}
          </select>
          <span class="field-error" data-error-for="courseId"></span>
        </div>
        <div class="form-field">
          <label class="form-label" for="edit-teacher-id">Teacher <span class="required-mark">*</span></label>
          <select id="edit-teacher-id" name="teacherId" class="select" required>
            ${teachers
              .map(
                (t) =>
                  `<option value="${escapeHtml(t.id)}" ${t.id === item.teacherId ? 'selected' : ''}>${escapeHtml(
                    t.name
                  )}</option>`
              )
              .join('')}
          </select>
          <span class="field-error" data-error-for="teacherId"></span>
        </div>
        <div class="form-field full">
          <span class="form-label">Rating <span class="required-mark">*</span></span>
          <div id="edit-rating-mount"></div>
          <span class="field-error" data-error-for="rating"></span>
        </div>
        <div class="form-field full">
          <label class="form-label" for="edit-comment">Comments <span class="required-mark">*</span></label>
          <textarea id="edit-comment" name="comment" class="textarea" maxlength="600" required>${escapeHtml(
            item.comment
          )}</textarea>
          <span class="field-error" data-error-for="comment"></span>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
      <button type="submit" form="cv-edit-feedback-form" class="btn btn-primary" id="cv-edit-save-btn">Save Changes</button>
    `,
    onMount: (dialog, close) => {
      const mount = dialog.querySelector('#edit-rating-mount');
      starControl = createStarRating({ value: item.rating });
      mount.appendChild(starControl.element);

      const form = dialog.querySelector('#cv-edit-feedback-form');
      const saveBtn = dialog.querySelector('#cv-edit-save-btn');

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const payload = {
          studentId: formData.get('studentId'),
          courseId: formData.get('courseId'),
          teacherId: formData.get('teacherId'),
          status: formData.get('status'),
          rating: starControl.getValue(),
          comment: formData.get('comment'),
        };

        form.querySelectorAll('[data-error-for]').forEach((el) => {
          el.textContent = '';
        });

        const { valid, errors } = validateFeedbackPayload(payload);
        if (!valid) {
          Object.entries(errors).forEach(([field, msg]) => {
            const errEl = form.querySelector(`[data-error-for="${field}"]`);
            if (errEl) errEl.textContent = msg;
          });
          return;
        }

        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving…';
        try {
          await feedbackService.updateFeedback(item.id, payload);
          showToast({
            title: 'Feedback updated',
            message: `Updated record for ${payload.studentId.trim().toUpperCase()}.`,
            variant: 'success',
          });
          close();
          if (onSaved) onSaved();
        } catch (err) {
          showToast({ title: 'Update failed', message: err.message, variant: 'error' });
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
        }
      });
    },
  });
}

export function openDeleteFeedbackModal(item, { onDeleted }) {
  openConfirmModal({
    title: 'Delete Feedback Submission',
    message: `Are you sure you want to delete feedback from ${item.studentId} for ${item.courseCode}? This action cannot be undone.`,
    confirmLabel: 'Delete Feedback',
    confirmVariant: 'danger',
    onConfirm: async () => {
      await feedbackService.deleteFeedback(item.id);
      showToast({
        title: 'Feedback deleted',
        message: `Removed submission from ${item.studentId}.`,
        variant: 'success',
      });
      if (onDeleted) onDeleted();
    },
  });
}
