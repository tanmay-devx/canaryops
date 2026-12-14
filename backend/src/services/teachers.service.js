import * as defaultRepo from "../repositories/dynamodb.repository.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_UPDATE_FIELDS = ["name", "email", "department", "title", "courseIds"];

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function validateCourseIds(courseIds) {
  if (!Array.isArray(courseIds)) {
    throw new ValidationError("courseIds must be an array of course IDs.");
  }

  const cleaned = [];
  const seen = new Set();

  for (const cid of courseIds) {
    if (typeof cid !== "string" || !cid.trim()) {
      throw new ValidationError("Each courseId must be a non-empty string.");
    }
    const trimmed = cid.trim();
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
    }
  }

  return cleaned;
}

export function createTeachersService({ tableName, repo = defaultRepo }) {
  function assertTable() {
    if (!tableName) {
      throw new Error("Teachers table configuration is missing.");
    }
  }

  return {
    async listTeachers() {
      assertTable();
      return repo.getAll(tableName);
    },

    async getTeacherById(id) {
      assertTable();
      const teacher = await repo.getById(tableName, id);
      if (!teacher) {
        throw new NotFoundError("Teacher not found.");
      }
      return teacher;
    },

    async createTeacher(payload) {
      assertTable();
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new ValidationError("Invalid teacher payload.");
      }

      const { name, email, department, title, courseIds } = payload;

      if (typeof name !== "string" || name.trim().length < 2) {
        throw new ValidationError("Teacher name is required.");
      }
      if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        throw new ValidationError("A valid teacher email is required.");
      }
      if (typeof department !== "string" || !department.trim()) {
        throw new ValidationError("Department is required.");
      }

      const normalizedEmail = normalizeEmail(email);
      const normalizedCourseIds = courseIds !== undefined ? validateCourseIds(courseIds) : [];
      const normalizedTitle =
        title !== undefined
          ? typeof title === "string" && title.trim()
            ? title.trim()
            : (() => {
                throw new ValidationError("Title must be a non-empty string.");
              })()
          : "Lecturer";

      const existing = await repo.getAll(tableName);
      if (existing.some((t) => normalizeEmail(t.email) === normalizedEmail)) {
        throw new ConflictError(`Teacher with email ${normalizedEmail} already exists.`);
      }

      const item = {
        id: `tch-${crypto.randomUUID()}`,
        name: name.trim(),
        email: normalizedEmail,
        department: department.trim(),
        title: normalizedTitle,
        courseIds: normalizedCourseIds,
      };

      await repo.create(tableName, item);
      return item;
    },

    async updateTeacher(id, payload) {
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

      const existingTeacher = await repo.getById(tableName, id);
      if (!existingTeacher) {
        throw new NotFoundError("Teacher not found.");
      }

      const updates = {};

      if (payload.name !== undefined) {
        if (typeof payload.name !== "string" || payload.name.trim().length < 2) {
          throw new ValidationError("Invalid teacher name.");
        }
        updates.name = payload.name.trim();
      }

      if (payload.email !== undefined) {
        if (typeof payload.email !== "string" || !EMAIL_REGEX.test(payload.email.trim())) {
          throw new ValidationError("Invalid teacher email.");
        }
        const normalizedEmail = normalizeEmail(payload.email);
        const allTeachers = await repo.getAll(tableName);
        if (allTeachers.some((t) => t.id !== id && normalizeEmail(t.email) === normalizedEmail)) {
          throw new ConflictError(`Teacher with email ${normalizedEmail} already exists.`);
        }
        updates.email = normalizedEmail;
      }

      if (payload.department !== undefined) {
        if (typeof payload.department !== "string" || !payload.department.trim()) {
          throw new ValidationError("Invalid department.");
        }
        updates.department = payload.department.trim();
      }

      if (payload.title !== undefined) {
        if (typeof payload.title !== "string" || !payload.title.trim()) {
          throw new ValidationError("Invalid title.");
        }
        updates.title = payload.title.trim();
      }

      if (payload.courseIds !== undefined) {
        updates.courseIds = validateCourseIds(payload.courseIds);
      }

      return repo.update(tableName, id, updates);
    },

    async deleteTeacher(id) {
      assertTable();
      const existing = await repo.getById(tableName, id);
      if (!existing) {
        throw new NotFoundError("Teacher not found.");
      }
      await repo.remove(tableName, id);
      return { message: "Teacher deleted successfully." };
    },
  };
}
