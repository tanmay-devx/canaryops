import { createStarRating } from '../components/StarRating.js';
import { showToast } from '../components/Toast.js';
import { iconHtml } from '../components/icons.js';
import { feedbackService } from '../services/feedback.service.js';
import { escapeHtml } from '../utils/formatters.js';
import { validateFeedbackPayload } from '../utils/validators.js';

export function renderSubmitFeedbackPage(container, { state, navigate, refresh }) {
  const { courses, teachers } = state;

  container.innerHTML = `
    <div class="page-header-row">
      <div>
        <p class="page-subtitle">Submit course and instructor feedback. New submissions immediately update dashboard analytics.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" data-sub-nav="feedback">
          View All Submissions
        </button>
      </div>
    </div>

    <div class="card" style="max-width: 760px;">
      <div class="card-header">
        <div>
          <h2 class="card-title">Student Feedback Form</h2>
          <p class="card-description">Fields marked with * are required</p>
        </div>
      </div>

      <form id="cv-submit-feedback-form" class="card-body" novalidate>
        <div class="form-grid">
          <div class="form-field">
            <label class="form-label" for="sub-student-id">
              Student ID <span class="required-mark">*</span>
            </label>
            <span id="sub-student-hint" class="field-hint">Format: STU-2025-0104</span>
            <input
              type="text"
              id="sub-student-id"
              name="studentId"
              class="input"
              placeholder="STU-2025-0104"
              required
              pattern="[A-Za-z0-9-]{4,24}"
              aria-describedby="sub-student-hint"
            />
            <span class="field-error" id="err-studentId" data-error-for="studentId"></span>
          </div>

          <div class="form-field">
            <label class="form-label" for="sub-course-id">
              Course <span class="required-mark">*</span>
            </label>
            <span class="field-hint">Select the course you are evaluating</span>
            <select id="sub-course-id" name="courseId" class="select" required>
              <option value="">Choose a course…</option>
              ${courses
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.id)}">${escapeHtml(c.code)} — ${escapeHtml(
                      c.name
                    )}</option>`
                )
                .join('')}
            </select>
            <span class="field-error" id="err-courseId" data-error-for="courseId"></span>
          </div>

          <div class="form-field full">
            <label class="form-label" for="sub-teacher-id">
              Instructor <span class="required-mark">*</span>
            </label>
            <select id="sub-teacher-id" name="teacherId" class="select" required>
              <option value="">Choose an instructor…</option>
              ${teachers
                .map(
                  (t) =>
                    `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${escapeHtml(
                      t.department
                    )})</option>`
                )
                .join('')}
            </select>
            <span class="field-error" id="err-teacherId" data-error-for="teacherId"></span>
          </div>

          <div class="form-field full">
            <span class="form-label">Overall Rating <span class="required-mark">*</span></span>
            <div id="sub-rating-mount"></div>
            <span class="field-error" id="err-rating" data-error-for="rating"></span>
          </div>

          <div class="form-field full">
            <label class="form-label" for="sub-comment">
              Feedback Comments <span class="required-mark">*</span>
            </label>
            <textarea
              id="sub-comment"
              name="comment"
              class="textarea"
              placeholder="Share constructive feedback on lectures, assignments, pacing, or support…"
              minlength="10"
              maxlength="600"
              required
            ></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="field-error" id="err-comment" data-error-for="comment"></span>
              <span class="char-counter" id="sub-char-counter">0 / 600</span>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:0.625rem;margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border-color);">
          <button type="reset" class="btn btn-secondary" id="sub-reset-btn">Reset Form</button>
          <button type="submit" class="btn btn-primary" id="sub-submit-btn">
            ${iconHtml('send', { size: 15 })}
            <span>Submit Feedback</span>
          </button>
        </div>
      </form>
    </div>
  `;

  container.querySelector('[data-sub-nav="feedback"]').addEventListener('click', () => {
    navigate('feedback');
  });

  const form = container.querySelector('#cv-submit-feedback-form');
  const courseSelect = container.querySelector('#sub-course-id');
  const teacherSelect = container.querySelector('#sub-teacher-id');
  const commentInput = container.querySelector('#sub-comment');
  const charCounter = container.querySelector('#sub-char-counter');
  const submitBtn = container.querySelector('#sub-submit-btn');

  const starControl = createStarRating({
    value: 0,
    onChange: () => {
      const err = form.querySelector('[data-error-for="rating"]');
      if (err) err.textContent = '';
    },
  });
  container.querySelector('#sub-rating-mount').appendChild(starControl.element);

  // Suggest matching teachers when a course is selected
  courseSelect.addEventListener('change', () => {
    const selectedCourseId = courseSelect.value;
    if (!selectedCourseId) return;
    const matching = teachers.filter((t) => (t.courseIds || []).includes(selectedCourseId));
    if (matching.length === 1) {
      teacherSelect.value = matching[0].id;
    }
  });

  commentInput.addEventListener('input', () => {
    charCounter.textContent = `${commentInput.value.length} / 600`;
  });

  form.addEventListener('reset', () => {
    starControl.setValue(0);
    charCounter.textContent = '0 / 600';
    form.querySelectorAll('[data-error-for]').forEach((el) => {
      el.textContent = '';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const payload = {
      studentId: data.get('studentId'),
      courseId: data.get('courseId'),
      teacherId: data.get('teacherId'),
      rating: starControl.getValue(),
      comment: data.get('comment'),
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
      showToast({
        title: 'Validation error',
        message: 'Please review the highlighted fields before submitting.',
        variant: 'error',
      });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Submitting…</span>';

    try {
      await feedbackService.createFeedback(payload);
      showToast({
        title: 'Feedback submitted',
        message: 'Thank you. Your feedback has been recorded and reflected in analytics.',
        variant: 'success',
      });
      form.reset();
      await refresh();
    } catch (err) {
      showToast({
        title: 'Submission failed',
        message: err.message || 'Unable to submit feedback.',
        variant: 'error',
      });
      submitBtn.disabled = false;
      submitBtn.innerHTML = `${iconHtml('send', { size: 15 })}<span>Submit Feedback</span>`;
    }
  });
}
