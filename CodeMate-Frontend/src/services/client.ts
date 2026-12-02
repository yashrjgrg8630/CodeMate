const AUTH_NO_REFRESH = new Set([
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/logout",
  "/api/auth/refresh",
]);

const PRODUCTION_FRONTEND_HOSTNAME = "codemate-ai.antideploy.app";
const PRODUCTION_API_URL = "https://codemateproject.antideploy.app";
const CLOUDFLARE_PAGES_HOSTNAME = "codemate-ai.pages.dev";
const CLOUDFLARE_PAGES_PREVIEW_HOSTNAME = /^[a-z0-9-]+\.codemate-ai\.pages\.dev$/;

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    // In browser on localhost / 127.0.0.1, always use same-origin window.location.origin
    // so Vite dev proxy handles /api seamlessly without cross-origin, CORS or Brave shield blocks.
    const isLocalhost =
      window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (isLocalhost) {
      return window.location.origin;
    }
    if (
      window.location.hostname === CLOUDFLARE_PAGES_HOSTNAME ||
      CLOUDFLARE_PAGES_PREVIEW_HOSTNAME.test(window.location.hostname)
    ) {
      return window.location.origin;
    }
    const configured = import.meta.env["VITE_API_URL"];
    if (configured) return configured.replace(/\/+$/, "");
    if (window.location.hostname === PRODUCTION_FRONTEND_HOSTNAME) {
      return PRODUCTION_API_URL;
    }
    return window.location.origin;
  }
  const configured = import.meta.env["VITE_API_URL"];
  if (configured) return configured.replace(/\/+$/, "");
  return "http://localhost:8787";
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiRequestOptions {
  /**
   * Set to false for requests whose caller derives its own state from a 401 (the session
   * probe), so a rejected refresh does not fan out an extra unauthorized event.
   */
  notifyUnauthorized?: boolean;
}

let refreshPromise: Promise<boolean> | undefined;

async function refreshSession(baseUrl: string): Promise<boolean> {
  if (!refreshPromise) {
    const refresh = async (): Promise<boolean> => {
      let response: Response;
      try {
        response = await fetch(`${baseUrl}/api/auth/refresh`, {
          method: "POST",
          credentials: "include",
          signal: AbortSignal.timeout(8_000),
        });
      } catch (error) {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("codemate:auth-unavailable"));
        }
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new ApiError("Session refresh timed out. Please try again.", 0, "TIMEOUT");
        }
        throw new ApiError(
          "Unable to verify your session. Check your connection and try again.",
          0,
          "AUTH_UNAVAILABLE",
        );
      }

      if (response.status === 401) return false;
      if (!response.ok) {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("codemate:auth-unavailable"));
        }
        throw new ApiError(
          `Unable to verify your session (server returned ${response.status}). Please try again.`,
          response.status,
          "AUTH_REFRESH_FAILED",
        );
      }
      return true;
    };

    refreshPromise = (async () => {
      try {
        if (typeof navigator !== "undefined" && navigator.locks) {
          return await navigator.locks.request("codemate-auth-refresh", refresh);
        }
        return await refresh();
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("codemate:auth-unavailable"));
        }
        throw new ApiError(
          "Unable to coordinate session refresh. Please try again.",
          0,
          "AUTH_REFRESH_FAILED",
        );
      }
    })().finally(() => {
      refreshPromise = undefined;
    });
  }
  return refreshPromise;
}

async function send<T>(
  path: string,
  init: RequestInit,
  retried: boolean,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const baseUrl = getApiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      credentials: "include",
      signal: init.signal ?? AbortSignal.timeout(path === "/api/auth/me" ? 8_000 : 30_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError("The request timed out. Please try again.", 0, "TIMEOUT");
    }
    const reason = error instanceof Error ? error.message : "Unknown fetch error";
    throw new ApiError(
      `The request failed before a response could be read: ${reason}. This may indicate a network or CORS error; check the browser Network panel for the HTTP status.`,
      0,
      "NETWORK_ERROR",
    );
  }

  // Attempt token refresh on 401 for authenticated endpoints (only once per request)
  if (response.status === 401 && !retried && !AUTH_NO_REFRESH.has(path)) {
    const refreshed = await refreshSession(baseUrl);
    if (refreshed) {
      return send<T>(path, init, true, options);
    }
  }

  const text = await response.text();
  let payload: unknown;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError("The backend returned an invalid response.", response.status);
      }
    }
  }

  if (!response.ok) {
    const body = payload as { error?: { message?: string; code?: string } } | undefined;

    // Only dispatch unauthorized if the session could not be refreshed
    if (
      response.status === 401 &&
      typeof window !== "undefined" &&
      !AUTH_NO_REFRESH.has(path) &&
      options.notifyUnauthorized !== false
    ) {
      window.dispatchEvent(new Event("codemate:unauthorized"));
    }

    const fallbackText =
      !body?.error?.message &&
      text &&
      text.trim().length > 0 &&
      text.trim().length <= 160 &&
      !text.trim().startsWith("<")
        ? `The request failed (${response.status}): ${text.trim()}`
        : `The request failed (${response.status}).`;

    throw new ApiError(body?.error?.message ?? fallbackText, response.status, body?.error?.code);
  }

  return payload as T;
}

export function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {},
): Promise<T> {
  return send<T>(path, init, false, options);
}
