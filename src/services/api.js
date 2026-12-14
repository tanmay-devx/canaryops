/**
 * Centralized API & Environment Configuration.
 * Only non-sensitive public configuration (VITE_*) is read here.
 */

const rawUseMock = import.meta.env.VITE_USE_MOCK_DATA;
const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;
const rawAppName = import.meta.env.VITE_APP_NAME;

export const ENV_CONFIG = {
  appName: rawAppName || 'canaryOps',
  useMockData: rawUseMock === undefined ? true : String(rawUseMock).toLowerCase() === 'true',
  apiBaseUrl: (rawBaseUrl || 'http://localhost:3000/api').replace(/\/+$/, ''),
};

export function validateEnvironment() {
  const warnings = [];

  if (!ENV_CONFIG.useMockData) {
    try {
      const parsed = new URL(ENV_CONFIG.apiBaseUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        warnings.push('VITE_API_BASE_URL must use http or https protocol.');
      }
    } catch {
      throw new Error(
        `Invalid VITE_API_BASE_URL "${ENV_CONFIG.apiBaseUrl}". Please provide a valid URL in .env.`
      );
    }
  }

  return {
    valid: true,
    warnings,
    config: ENV_CONFIG,
  };
}

export async function apiRequest(endpoint, options = {}) {
  const url = `${ENV_CONFIG.apiBaseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), options.timeoutMs || 10000);

  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        if (body?.message) message = body.message;
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      throw new Error(message);
    }

    if (response.status === 204) return null;
    return await response.json();
  } finally {
    window.clearTimeout(timeoutId);
  }
}
