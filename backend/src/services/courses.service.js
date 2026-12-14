import * as defaultRepo from "../repositories/dynamodb.repository.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";

const ALLOWED_UPDATE_FIELDS = ["code", "name", "department", "credits", "semester"];

function normalizeCode(code) {
  return String(code).trim().toUpperCase();
}

function validateCredits(credits) {
  const num = Number(credits);
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    throw new ValidationError("Credits must be an integer between 1 and 12.");
  }
  return num;
}

export function createCoursesService({ tableName, repo = defaultRepo }) {
  function assertTable() {
    if (!tableName) {
      throw new Error("Courses table configuration is missing.");
    }
  }

  return {
    async listCourses() {
      assertTable();
      return repo.getAll(tableName);
    },

    async getCourseById(id) {
      assertTable();
      const course = await repo.getById(tableName, id);
      if (!course) {
        throw new NotFoundError("Course not found.");
      }
      return course;
    },

    async createCourse(payload) {
      assertTable();
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new ValidationError("Invalid course payload.");
      }

      const { code, name, department, credits, semester } = payload;

      if (typeof code !== "string" || !code.trim()) {
        throw new ValidationError("Course code is required.");
      }
      if (typeof name !== "string" || name.trim().length < 2) {
        throw new ValidationError("Course name is required.");
      }
      if (typeof department !== "string" || !department.trim()) {
        throw new ValidationError("Department is required.");
      }

      const normalizedCode = normalizeCode(code);
      const normalizedCredits = credits !== undefined ? validateCredits(credits) : 3;
      const normalizedSemester =
        semester !== undefined
          ? typeof semester === "string" && semester.trim()
            ? semester.trim()
            : (() => {
                throw new ValidationError("Semester must be a non-empty string.");
              })()
          : "Fall 2026";

      const existing = await repo.getAll(tableName);
      if (existing.some((c) => normalizeCode(c.code) === normalizedCode)) {
        throw new ConflictError(`Course code ${normalizedCode} already exists.`);
      }

      const item = {
        id: `crs-${crypto.randomUUID()}`,
        code: normalizedCode,
        name: name.trim(),
        department: department.trim(),
        credits: normalizedCredits,
        semester: normalizedSemester,
      };

      await repo.create(tableName, item);
      return item;
    },

    async updateCourse(id, payload) {
      assertTable();
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new ValidationError("Invalid update data.");
      }

      const keys = Object.keys(payload);
      if (keys.length === 0) {
        throw new ValidationError("No update fields provided.");
      }

      const unsupported = keys.filter((k) => !ALLOWED_UPDATE_FIELDS.includes(k));
      if (unsupported.length > 0) {
        throw new ValidationError(`Unsupported fields: ${unsupported.join(", ")}`);
      }

      const existingCourse = await repo.getById(tableName, id);
      if (!existingCourse) {
        throw new NotFoundError("Course not found.");
      }

      const updates = {};

      if (payload.code !== undefined) {
        if (typeof payload.code !== "string" || !payload.code.trim()) {
          throw new ValidationError("Invalid course code.");
        }
        const normalizedCode = normalizeCode(payload.code);
        const allCourses = await repo.getAll(tableName);
        if (allCourses.some((c) => c.id !== id && normalizeCode(c.code) === normalizedCode)) {
          throw new ConflictError(`Course code ${normalizedCode} already exists.`);
        }
        updates.code = normalizedCode;
      }

      if (payload.name !== undefined) {
        if (typeof payload.name !== "string" || payload.name.trim().length < 2) {
          throw new ValidationError("Invalid course name.");
        }
        updates.name = payload.name.trim();
      }

      if (payload.department !== undefined) {
        if (typeof payload.department !== "string" || !payload.department.trim()) {
          throw new ValidationError("Invalid department.");
        }
        updates.department = payload.department.trim();
      }

      if (payload.credits !== undefined) {
        updates.credits = validateCredits(payload.credits);
      }

      if (payload.semester !== undefined) {
        if (typeof payload.semester !== "string" || !payload.semester.trim()) {
          throw new ValidationError("Invalid semester.");
        }
        updates.semester = payload.semester.trim();
      }

      return repo.update(tableName, id, updates);
    },

    async deleteCourse(id) {
      assertTable();
      const existing = await repo.getById(tableName, id);
      if (!existing) {
        throw new NotFoundError("Course not found.");
      }
      await repo.remove(tableName, id);
      return { message: "Course deleted successfully." };
    },
  };
}
