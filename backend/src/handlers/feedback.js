
// canaryOps Feedback CRUD Lambda (Canary10Percent5Minutes)
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from "../repositories/dynamodb.repository.js";

const TABLE_NAME = process.env.FEEDBACK_TABLE;

function response(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  };
}

function parseBody(event) {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
}

export const handler = async (event) => {
  try {
    const method = event.requestContext?.http?.method;
    const id = event.pathParameters?.id;

    if (!TABLE_NAME) {
      throw new Error("Feedback table configuration is missing.");
    }

    if (method === "GET" && !id) {
      const feedback = await getAll(TABLE_NAME);
      return response(200, feedback);
    }

    if (method === "GET" && id) {
      const item = await getById(TABLE_NAME, id);

      if (!item) {
        return response(404, { message: "Feedback not found." });
      }

      return response(200, item);
    }

    if (method === "POST") {
      const payload = parseBody(event);

      if (!payload) {
        return response(400, { message: "Invalid JSON body." });
      }

      const { studentId, courseId, teacherId, rating, comment } = payload;

      if (
        typeof studentId !== "string" ||
        !studentId.trim() ||
        typeof courseId !== "string" ||
        !courseId.trim() ||
        typeof teacherId !== "string" ||
        !teacherId.trim() ||
        !Number.isInteger(Number(rating)) ||
        Number(rating) < 1 ||
        Number(rating) > 5 ||
        typeof comment !== "string" ||
        !comment.trim()
      ) {
        return response(400, { message: "Invalid feedback data." });
      }

      const item = {
        id: `fb-${crypto.randomUUID()}`,
        studentId: studentId.trim().toUpperCase(),
        courseId: courseId.trim(),
        teacherId: teacherId.trim(),
        rating: Number(rating),
        comment: comment.trim(),
        submittedAt: new Date().toISOString(),
        status: Number(rating) <= 2 ? "Flagged" : "Pending",
      };

      await create(TABLE_NAME, item);
      return response(201, item);
    }

    if (method === "PATCH" && id) {
      const payload = parseBody(event);

      if (!payload || Object.keys(payload).length === 0) {
        return response(400, { message: "Invalid update data." });
      }

      const allowedFields = [
        "studentId",
        "courseId",
        "teacherId",
        "rating",
        "comment",
        "status",
      ];

      const invalidFields = Object.keys(payload).filter(
        (field) => !allowedFields.includes(field)
      );

      if (invalidFields.length) {
        return response(400, {
          message: `Unsupported fields: ${invalidFields.join(", ")}`,
        });
      }

      if (
        payload.rating !== undefined &&
        (!Number.isInteger(Number(payload.rating)) ||
          Number(payload.rating) < 1 ||
          Number(payload.rating) > 5)
      ) {
        return response(400, { message: "Rating must be between 1 and 5." });
      }

      const updates = { ...payload };

      if (updates.studentId !== undefined) {
        if (typeof updates.studentId !== "string" || !updates.studentId.trim()) {
          return response(400, { message: "Invalid student ID." });
        }
        updates.studentId = updates.studentId.trim().toUpperCase();
      }

      if (updates.comment !== undefined) {
        if (typeof updates.comment !== "string" || !updates.comment.trim()) {
          return response(400, { message: "Invalid comment." });
        }
        updates.comment = updates.comment.trim();
      }

      if (updates.rating !== undefined) {
        updates.rating = Number(updates.rating);
      }

      if (updates.status !== undefined &&
          !["Flagged", "Pending", "Reviewed"].includes(updates.status)) {
        return response(400, { message: "Invalid feedback status." });
      }

      const existing = await getById(TABLE_NAME, id);

      if (!existing) {
        return response(404, { message: "Feedback not found." });
      }

      const item = await update(TABLE_NAME, id, updates);
      return response(200, item);
    }

    if (method === "DELETE" && id) {
      const existing = await getById(TABLE_NAME, id);

      if (!existing) {
        return response(404, { message: "Feedback not found." });
      }

      await remove(TABLE_NAME, id);
      return response(200, { message: "Feedback deleted successfully." });
    }

    return response(405, { message: "Method not allowed." });
  } catch (error) {
    console.error("Feedback handler error:", error);

    if (error.name === "ConditionalCheckFailedException") {
      return response(404, { message: "Feedback not found." });
    }

    return response(500, { message: "Internal server error." });
  }
};
// canaryOps canary deployment test - revision 69