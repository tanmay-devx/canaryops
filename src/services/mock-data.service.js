import {
  INITIAL_COURSES,
  INITIAL_FEEDBACK,
  INITIAL_SETTINGS,
  INITIAL_TEACHERS,
} from '../data/mock-data.js';
import { clearAppStorage, readStorage, STORAGE_KEYS, writeStorage } from '../utils/storage.js';

/**
 * Local mock data persistence service backed by localStorage.
 */

function simulateLatency(ms = 120) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getFeedbackList() {
  const list = readStorage(STORAGE_KEYS.FEEDBACK, INITIAL_FEEDBACK);
  if (!window.localStorage.getItem(STORAGE_KEYS.FEEDBACK)) {
    writeStorage(STORAGE_KEYS.FEEDBACK, list);
  }
  return list;
}

function getCourseList() {
  const list = readStorage(STORAGE_KEYS.COURSES, INITIAL_COURSES);
  if (!window.localStorage.getItem(STORAGE_KEYS.COURSES)) {
    writeStorage(STORAGE_KEYS.COURSES, list);
  }
  return list;
}

function getTeacherList() {
  const list = readStorage(STORAGE_KEYS.TEACHERS, INITIAL_TEACHERS);
  if (!window.localStorage.getItem(STORAGE_KEYS.TEACHERS)) {
    writeStorage(STORAGE_KEYS.TEACHERS, list);
  }
  return list;
}

function getSettingsObj() {
  const settings = readStorage(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
  if (!window.localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
    writeStorage(STORAGE_KEYS.SETTINGS, settings);
  }
  return settings;
}

export const mockDataService = {
  async getAllData() {
    return {
      feedback: getFeedbackList(),
      courses: getCourseList(),
      teachers: getTeacherList(),
      settings: getSettingsObj(),
    };
  },

  async createFeedback(payload) {
    await simulateLatency(220);
    const list = getFeedbackList();
    const nextItem = {
      id: `fb-${Date.now().toString().slice(-6)}`,
      studentId: payload.studentId.trim().toUpperCase(),
      courseId: payload.courseId,
      teacherId: payload.teacherId,
      rating: Number(payload.rating),
      comment: payload.comment.trim(),
      submittedAt: new Date().toISOString(),
      status: Number(payload.rating) <= 2 ? 'Flagged' : 'Pending',
    };
    const updated = [nextItem, ...list];
    writeStorage(STORAGE_KEYS.FEEDBACK, updated);
    return nextItem;
  },

  async updateFeedback(id, updates) {
    await simulateLatency(160);
    const list = getFeedbackList();
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) throw new Error('Feedback record not found.');

    const updatedItem = {
      ...list[index],
      ...updates,
      rating: updates.rating !== undefined ? Number(updates.rating) : list[index].rating,
      comment: updates.comment !== undefined ? updates.comment.trim() : list[index].comment,
      studentId:
        updates.studentId !== undefined
          ? updates.studentId.trim().toUpperCase()
          : list[index].studentId,
    };
    list[index] = updatedItem;
    writeStorage(STORAGE_KEYS.FEEDBACK, list);
    return updatedItem;
  },

  async deleteFeedback(id) {
    await simulateLatency(140);
    const list = getFeedbackList();
    const filtered = list.filter((item) => item.id !== id);
    writeStorage(STORAGE_KEYS.FEEDBACK, filtered);
    return true;
  },

  async createCourse(payload) {
    await simulateLatency(160);
    const courses = getCourseList();
    const code = payload.code.trim().toUpperCase();
    if (courses.some((c) => c.code.toUpperCase() === code)) {
      throw new Error(`Course code ${code} already exists.`);
    }
    const nextCourse = {
      id: `crs-${Date.now().toString().slice(-5)}`,
      code,
      name: payload.name.trim(),
      department: payload.department.trim(),
      credits: Number(payload.credits) || 3,
      semester: payload.semester?.trim() || 'Fall 2026',
    };
    const updated = [...courses, nextCourse];
    writeStorage(STORAGE_KEYS.COURSES, updated);
    return nextCourse;
  },

  async updateCourse(id, updates) {
    await simulateLatency(140);
    const courses = getCourseList();
    const idx = courses.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Course not found.');
    const code = (updates.code ?? courses[idx].code).trim().toUpperCase();
    if (courses.some((c) => c.id !== id && c.code.toUpperCase() === code)) {
      throw new Error(`Course code ${code} already exists.`);
    }
    courses[idx] = {
      ...courses[idx],
      ...updates,
      code,
      name: (updates.name ?? courses[idx].name).trim(),
      department: (updates.department ?? courses[idx].department).trim(),
      credits: Number(updates.credits ?? courses[idx].credits) || 3,
    };
    writeStorage(STORAGE_KEYS.COURSES, courses);
    return courses[idx];
  },

  async deleteCourse(id) {
    await simulateLatency(140);
    const courses = getCourseList().filter((c) => c.id !== id);
    writeStorage(STORAGE_KEYS.COURSES, courses);
    return true;
  },

  async saveSettings(nextSettings) {
    await simulateLatency(120);
    writeStorage(STORAGE_KEYS.SETTINGS, nextSettings);
    return nextSettings;
  },

  async resetDemoData() {
    clearAppStorage();
    writeStorage(STORAGE_KEYS.FEEDBACK, INITIAL_FEEDBACK);
    writeStorage(STORAGE_KEYS.COURSES, INITIAL_COURSES);
    writeStorage(STORAGE_KEYS.TEACHERS, INITIAL_TEACHERS);
    writeStorage(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
    return {
      feedback: structuredClone(INITIAL_FEEDBACK),
      courses: structuredClone(INITIAL_COURSES),
      teachers: structuredClone(INITIAL_TEACHERS),
      settings: structuredClone(INITIAL_SETTINGS),
    };
  },
};
