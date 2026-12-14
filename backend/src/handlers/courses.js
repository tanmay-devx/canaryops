import { createCoursesService } from "../services/courses.service.js";
import { MethodNotAllowedError } from "../utils/errors.js";
import { handleHandlerError, jsonResponse, parseJsonBody } from "../utils/http.js";

export function buildCoursesHandler(service) {
  return async (event) => {
    try {
      const method = event?.requestContext?.http?.method;
      const id = event?.pathParameters?.id;

      if (method === "GET" && !id) {
        const courses = await service.listCourses();
        return jsonResponse(200, courses);
      }

      if (method === "GET" && id) {
        const course = await service.getCourseById(id);
        return jsonResponse(200, course);
      }

      if (method === "POST" && !id) {
        const payload = parseJsonBody(event);
        if (!payload) {
          return jsonResponse(400, { message: "Invalid JSON body." });
        }
        const created = await service.createCourse(payload);
        return jsonResponse(201, created);
      }

      if (method === "PATCH" && id) {
        const payload = parseJsonBody(event);
        if (!payload) {
          return jsonResponse(400, { message: "Invalid JSON body." });
        }
        const updated = await service.updateCourse(id, payload);
        return jsonResponse(200, updated);
      }

      if (method === "DELETE" && id) {
        const result = await service.deleteCourse(id);
        return jsonResponse(200, result);
      }

      throw new MethodNotAllowedError();
    } catch (error) {
      return handleHandlerError(error, "Courses handler");
    }
  };
}

export const handler = (event) => {
  const service = createCoursesService({ tableName: process.env.COURSES_TABLE });
  return buildCoursesHandler(service)(event);
};
