const STORAGE_KEYS = {
  FEEDBACK: 'canaryops_feedback_v1',
  COURSES: 'canaryops_courses_v1',
  TEACHERS: 'canaryops_teachers_v1',
  SETTINGS: 'canaryops_settings_v1',
};

export function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

export function clearAppStorage() {
  Object.values(STORAGE_KEYS).forEach((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  });
}

export { STORAGE_KEYS };
