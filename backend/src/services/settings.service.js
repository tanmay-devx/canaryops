import * as defaultRepo from "../repositories/dynamodb.repository.js";
import { ValidationError } from "../utils/errors.js";

const SETTINGS_RECORD_ID = "default";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DEFAULT_SETTINGS = {
  profile: {
    name: "Dr. Maya Patel",
    role: "Academic Affairs Administrator",
    email: "m.patel@university.edu",
    department: "Office of Academic Quality",
  },
  preferences: {
    defaultPageSize: 8,
    compactTables: false,
    theme: "light",
  },
  notifications: {
    emailDigest: true,
    flaggedAlerts: true,
    weeklySummary: false,
  },
};

function sanitizeSettingsResponse(record) {
  return {
    profile: record.profile,
    preferences: record.preferences,
    notifications: record.notifications,
  };
}

export function createSettingsService({ tableName, repo = defaultRepo }) {
  function assertTable() {
    if (!tableName) {
      throw new Error("Settings table configuration is missing.");
    }
  }

  return {
    async getSettings() {
      assertTable();
      const stored = await repo.getById(tableName, SETTINGS_RECORD_ID);
      if (!stored) {
        return structuredClone(DEFAULT_SETTINGS);
      }
      return sanitizeSettingsResponse(stored);
    },

    async saveSettings(payload) {
      assertTable();
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new ValidationError("Invalid settings payload.");
      }

      const { profile, preferences, notifications } = payload;

      if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
        throw new ValidationError("Settings profile object is required.");
      }
      if (typeof profile.name !== "string" || !profile.name.trim()) {
        throw new ValidationError("Profile name is required.");
      }
      if (typeof profile.email !== "string" || !EMAIL_REGEX.test(profile.email.trim())) {
        throw new ValidationError("A valid profile email is required.");
      }

      if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
        throw new ValidationError("Settings preferences object is required.");
      }
      const pageSize = Number(preferences.defaultPageSize);
      if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
        throw new ValidationError("defaultPageSize must be an integer between 1 and 100.");
      }
      if (typeof preferences.compactTables !== "boolean") {
        throw new ValidationError("compactTables must be a boolean.");
      }
      if (!["light", "dark"].includes(preferences.theme)) {
        throw new ValidationError("theme must be 'light' or 'dark'.");
      }

      if (!notifications || typeof notifications !== "object" || Array.isArray(notifications)) {
        throw new ValidationError("Settings notifications object is required.");
      }
      if (
        typeof notifications.emailDigest !== "boolean" ||
        typeof notifications.flaggedAlerts !== "boolean" ||
        typeof notifications.weeklySummary !== "boolean"
      ) {
        throw new ValidationError("Notification flags must be booleans.");
      }

      const record = {
        id: SETTINGS_RECORD_ID,
        profile: {
          name: profile.name.trim(),
          role:
            typeof profile.role === "string" && profile.role.trim()
              ? profile.role.trim()
              : DEFAULT_SETTINGS.profile.role,
          email: profile.email.trim().toLowerCase(),
          department:
            typeof profile.department === "string" && profile.department.trim()
              ? profile.department.trim()
              : DEFAULT_SETTINGS.profile.department,
        },
        preferences: {
          defaultPageSize: pageSize,
          compactTables: preferences.compactTables,
          theme: preferences.theme,
        },
        notifications: {
          emailDigest: notifications.emailDigest,
          flaggedAlerts: notifications.flaggedAlerts,
          weeklySummary: notifications.weeklySummary,
        },
      };

      await repo.upsert(tableName, record);
      return sanitizeSettingsResponse(record);
    },
  };
}
