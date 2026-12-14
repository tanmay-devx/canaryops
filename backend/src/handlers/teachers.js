import { createTeachersService } from "../services/teachers.service.js";
import { MethodNotAllowedError } from "../utils/errors.js";
import { handleHandlerError, jsonResponse, parseJsonBody } from "../utils/http.js";

export function buildTeachersHandler(service) {
  return async (event) => {
    try {
      const method = event?.requestContext?.http?.method;
      const id = event?.pathParameters?.id;

      if (method === "GET" && !id) {
        const teachers = await service.listTeachers();
        return jsonResponse(200, teachers);
      }

      if (method === "GET" && id) {
        const teacher = await service.getTeacherById(id);
        return jsonResponse(200, teacher);
      }

      if (method === "POST" && !id) {
        const payload = parseJsonBody(event);
        if (!payload) {
          return jsonResponse(400, { message: "Invalid JSON body." });
        }
        const created = await service.createTeacher(payload);
        return jsonResponse(201, created);
      }

      if (method === "PATCH" && id) {
        const payload = parseJsonBody(event);
        if (!payload) {
          return jsonResponse(400, { message: "Invalid JSON body." });
        }
        const updated = await service.updateTeacher(id, payload);
        return jsonResponse(200, updated);
      }

      if (method === "DELETE" && id) {
        const result = await service.deleteTeacher(id);
        return jsonResponse(200, result);
      }

      throw new MethodNotAllowedError();
    } catch (error) {
      return handleHandlerError(error, "Teachers handler");
    }
  };
}

export const handler = (event) => {
  const service = createTeachersService({ tableName: process.env.TEACHERS_TABLE });
  return buildTeachersHandler(service)(event);
};
