import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { ZodError } from "zod";
import type { Env } from "./config/env.js";
import { AppError } from "./lib/errors.js";
import { isAllowedFrontendOrigin } from "./lib/frontend-origin.js";
import type { AppBindings } from "./lib/http.js";
import { configureLogger, logger } from "./lib/logger.js";
import type { Db } from "./lib/prisma.js";
import { clientIp, MemoryRateLimiter, rateLimit } from "./middleware/rate-limit.js";
import { noStore, originGuard, requestId } from "./middleware/security.js";
import { createApiRoutes } from "./routes/api.js";
import { createAuthRoutes } from "./routes/auth.js";
import type { AIService } from "./services/ai/ai-service.js";
import { AuthService } from "./services/auth.js";

export interface AppDeps {
  env: Env;
  db: Db;
  d1: D1Database;
  ai: AIService;
  /** Injectable for tests (Google OAuth token exchange). */
  fetchImpl?: typeof fetch;
}

export function createApp(deps: AppDeps): Hono<AppBindings> {
  const { env, db, d1, ai } = deps;
  configureLogger(env.NODE_ENV, env.LOG_LEVEL);
  const app = new Hono<AppBindings>();
  const limiter = new MemoryRateLimiter();
  const auth = new AuthService(env, db, d1);

  const isAllowedOrigin = (origin: string): boolean => {
    if (isAllowedFrontendOrigin(origin, env.FRONTEND_ORIGIN)) return true;
    if (env.NODE_ENV === "development") {
      return /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin);
    }
    return false;
  };

  app.use("*", requestId);
  app.use("*", secureHeaders());
  app.use(
    "/api/*",
    cors({
      origin: (origin) => (origin && isAllowedOrigin(origin) ? origin : env.FRONTEND_ORIGIN),
      credentials: true,
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
      maxAge: 600,
    }),
  );
  app.options("/api/*", (c) => c.body(null, 204));
  app.use("/api/*", noStore);
  app.use("/api/*", originGuard(isAllowedOrigin));
  app.use(
    "/api/*",
    rateLimit({
      limiter,
      name: "general",
      limit: env.GENERAL_RATE_LIMIT_PER_MIN,
      windowMs: 60_000,
      key: (c) => clientIp(c, env.TRUST_PROXY),
    }),
  );
  app.use(
    "/api/*",
    bodyLimit({
      maxSize: 256 * 1024,
      onError: (c) => c.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large." } }, 413),
    }),
  );

  app.get("/health", async (c) => {
    await db.$queryRaw`SELECT 1`;
    return c.json({ ok: true });
  });

  app.route("/api/auth", createAuthRoutes({ env, auth, limiter, fetchImpl: deps.fetchImpl ?? fetch }));
  app.route(
    "/api",
    createApiRoutes({ env, db, d1, ai, auth, limiter, fetchImpl: deps.fetchImpl ?? fetch }),
  );

  app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "Route not found." } }, 404));

  app.onError((err, c) => {
    const origin = c.req.header("origin");
    if (origin && isAllowedOrigin(origin)) {
      c.header("Access-Control-Allow-Origin", origin);
      c.header("Access-Control-Allow-Credentials", "true");
      c.header("Vary", "Origin");
    }

    if (err instanceof AppError) {
      for (const [k, v] of Object.entries(err.headers ?? {})) c.header(k, v);
      return c.json(
        { error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
        err.status,
      );
    }
    if (err instanceof ZodError) {
      return c.json({ error: { code: "VALIDATION_ERROR", message: err.issues[0]?.message ?? "Invalid request." } }, 400);
    }
    logger.error("request.unhandled", {
      requestId: c.get("requestId"),
      path: c.req.path,
      name: err instanceof Error ? err.name : "unknown",
      message: err instanceof Error ? err.message : String(err),
    });
    return c.json({ error: { code: "INTERNAL", message: "Something went wrong on our side." } }, 500);
  });

  return app;
}
