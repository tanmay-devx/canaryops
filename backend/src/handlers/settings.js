import { createSettingsService } from "../services/settings.service.js";
import { MethodNotAllowedError } from "../utils/errors.js";
import { handleHandlerError, jsonResponse, parseJsonBody } from "../utils/http.js";

export function buildSettingsHandler(service) {
  return async (event) => {
    try {
      const method = event?.requestContext?.http?.method;

      if (method === "GET") {
        const settings = await service.getSettings();
        return jsonResponse(200, settings);
      }

      if (method === "PUT") {
        const payload = parseJsonBody(event);
        if (!payload) {
          return jsonResponse(400, { message: "Invalid JSON body." });
        }
        const updated = await service.saveSettings(payload);
        return jsonResponse(200, updated);
      }

      throw new MethodNotAllowedError();
    } catch (error) {
      return handleHandlerError(error, "Settings handler");
    }
  };
}

export const handler = (event) => {
  const service = createSettingsService({ tableName: process.env.SETTINGS_TABLE });
  return buildSettingsHandler(service)(event);
};
