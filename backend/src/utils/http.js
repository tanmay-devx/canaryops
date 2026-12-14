import { AppError } from "./errors.js";

export function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  };
}

export function parseJsonBody(event) {
  if (event?.body === undefined || event?.body === null || event?.body === "") {
    return {};
  }

  if (typeof event.body === "object") {
    return event.body;
  }

  try {
    return JSON.parse(event.body);
  } catch {
    return null;
  }
}

export function handleHandlerError(error, label = "Handler") {
  if (error instanceof AppError) {
    return jsonResponse(error.statusCode, { message: error.message });
  }

  if (error?.name === "ConditionalCheckFailedException") {
    return jsonResponse(404, { message: "Record not found." });
  }

  console.error(`${label} error:`, error);
  return jsonResponse(500, { message: "Internal server error." });
}
