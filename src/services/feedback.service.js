import { ENV_CONFIG, apiRequest } from './api.js';
import { mockDataService } from './mock-data.service.js';

/**
 * Unified domain service for feedback, courses, teachers, settings, and derived analytics.
 * Switches cleanly between mock mode and REST API mode via ENV_CONFIG.useMockData.
 */

const listeners = new Set();

export function subscribeDataChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notifyChange() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Prevent one subscriber error from breaking others
    }
  });
}

export const feedbackService = {
  async getSnapshot() {
    if (ENV_CONFIG.useMockData) {
      return mockDataService.getAllData();
    }
    const [feedback, courses, teachers, settings] = await Promise.all([
      apiRequest('/feedback'),
      apiRequest('/courses'),
      apiRequest('/teachers'),
      apiRequest('/settings'),
    ]);
    return { feedback, courses, teachers, settings };
  },

  async createFeedback(payload) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.createFeedback(payload)
      : await apiRequest('/feedback', { method: 'POST', body: JSON.stringify(payload) });
    notifyChange();
    return result;
  },

  async updateFeedback(id, updates) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.updateFeedback(id, updates)
      : await apiRequest(`/feedback/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
    notifyChange();
    return result;
  },

  async deleteFeedback(id) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.deleteFeedback(id)
      : await apiRequest(`/feedback/${id}`, { method: 'DELETE' });
    notifyChange();
    return result;
  },

  async createCourse(payload) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.createCourse(payload)
      : await apiRequest('/courses', { method: 'POST', body: JSON.stringify(payload) });
    notifyChange();
    return result;
  },

  async updateCourse(id, updates) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.updateCourse(id, updates)
      : await apiRequest(`/courses/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
    notifyChange();
    return result;
  },

  async deleteCourse(id) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.deleteCourse(id)
      : await apiRequest(`/courses/${id}`, { method: 'DELETE' });
    notifyChange();
    return result;
  },

  async saveSettings(settings) {
    const result = ENV_CONFIG.useMockData
      ? await mockDataService.saveSettings(settings)
      : await apiRequest('/settings', { method: 'PUT', body: JSON.stringify(settings) });
    notifyChange();
    return result;
  },

  async resetDemoData() {
    const result = await mockDataService.resetDemoData();
    notifyChange();
    return result;
  },
};

/**
 * Derive enriched feedback records with course & teacher metadata.
 */
export function enrichFeedback(feedback, courses, teachers) {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  return feedback.map((item) => {
    const course = courseMap.get(item.courseId);
    const teacher = teacherMap.get(item.teacherId);
    return {
      ...item,
      courseCode: course?.code || 'N/A',
      courseName: course?.name || 'Unknown Course',
      department: course?.department || teacher?.department || 'General',
      teacherName: teacher?.name || 'Unknown Instructor',
    };
  });
}

/**
 * Derive all dashboard and analytics metrics from a single dataset.
 */
export function deriveAnalytics(feedback, courses, teachers) {
  const totalFeedback = feedback.length;
  const averageRating =
    totalFeedback > 0
      ? feedback.reduce((sum, f) => sum + Number(f.rating || 0), 0) / totalFeedback
      : 0;

  const flaggedCount = feedback.filter((f) => f.status === 'Flagged').length;
  const pendingCount = feedback.filter((f) => f.status === 'Pending').length;
  const reviewedCount = feedback.filter((f) => f.status === 'Reviewed').length;

  // Rating distribution [1, 2, 3, 4, 5]
  const ratingCounts = [0, 0, 0, 0, 0];
  feedback.forEach((f) => {
    const r = Math.min(5, Math.max(1, Math.round(Number(f.rating))));
    ratingCounts[r - 1] += 1;
  });

  // Monthly submissions over time (sorted chronologically)
  const monthBuckets = new Map();
  feedback.forEach((f) => {
    const d = new Date(f.submittedAt);
    if (Number.isNaN(d.getTime())) return;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(d);
    const current = monthBuckets.get(key) || { key, label, count: 0, ratingSum: 0 };
    current.count += 1;
    current.ratingSum += Number(f.rating || 0);
    monthBuckets.set(key, current);
  });

  const timeline = [...monthBuckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((m) => ({
      ...m,
      avgRating: m.count > 0 ? Number((m.ratingSum / m.count).toFixed(2)) : 0,
    }));

  // Course-wise aggregation
  const courseStats = courses.map((course) => {
    const items = feedback.filter((f) => f.courseId === course.id);
    const count = items.length;
    const avg = count > 0 ? items.reduce((s, f) => s + Number(f.rating), 0) / count : 0;
    return {
      ...course,
      feedbackCount: count,
      averageRating: Number(avg.toFixed(2)),
    };
  });

  // Teacher-wise aggregation
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const teacherStats = teachers.map((teacher) => {
    const items = feedback.filter((f) => f.teacherId === teacher.id);
    const count = items.length;
    const avg = count > 0 ? items.reduce((s, f) => s + Number(f.rating), 0) / count : 0;
    const handledCourses = (teacher.courseIds || [])
      .map((cid) => courseById.get(cid))
      .filter(Boolean);
    return {
      ...teacher,
      handledCourses,
      feedbackCount: count,
      averageRating: Number(avg.toFixed(2)),
    };
  });

  return {
    totalFeedback,
    averageRating: Number(averageRating.toFixed(2)),
    totalCourses: courses.length,
    totalTeachers: teachers.length,
    flaggedCount,
    pendingCount,
    reviewedCount,
    ratingCounts,
    timeline,
    courseStats,
    teacherStats,
  };
}
