/**
 * Form & input validation utilities.
 */

const STUDENT_ID_REGEX = /^[A-Za-z0-9-]{4,24}$/;
const COURSE_CODE_REGEX = /^[A-Za-z]{2,6}-\d{2,4}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFeedbackPayload(payload) {
  const errors = {};

  const studentId = (payload.studentId || '').trim();
  if (!studentId) {
    errors.studentId = 'Student ID is required.';
  } else if (!STUDENT_ID_REGEX.test(studentId)) {
    errors.studentId = 'Use 4–24 letters, numbers, or hyphens (e.g. STU-2025-0104).';
  }

  if (!payload.courseId) {
    errors.courseId = 'Please select a course.';
  }

  if (!payload.teacherId) {
    errors.teacherId = 'Please select a teacher.';
  }

  const rating = Number(payload.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Please select a rating between 1 and 5 stars.';
  }

  const comment = (payload.comment || '').trim();
  if (!comment) {
    errors.comment = 'Please provide your feedback comments.';
  } else if (comment.length < 10) {
    errors.comment = 'Feedback comment must be at least 10 characters.';
  } else if (comment.length > 600) {
    errors.comment = 'Feedback comment cannot exceed 600 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCoursePayload(payload) {
  const errors = {};
  const code = (payload.code || '').trim().toUpperCase();
  const name = (payload.name || '').trim();
  const department = (payload.department || '').trim();

  if (!code) {
    errors.code = 'Course code is required.';
  } else if (!COURSE_CODE_REGEX.test(code)) {
    errors.code = 'Use format like CS-301 or MATH-215.';
  }

  if (!name || name.length < 3) {
    errors.name = 'Course name must be at least 3 characters.';
  }

  if (!department) {
    errors.department = 'Department is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateProfilePayload(payload) {
  const errors = {};
  if (!payload.name?.trim()) {
    errors.name = 'Full name is required.';
  }
  if (!payload.email?.trim() || !EMAIL_REGEX.test(payload.email.trim())) {
    errors.email = 'Enter a valid university email address.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
