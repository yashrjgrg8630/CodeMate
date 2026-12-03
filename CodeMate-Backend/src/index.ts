import { Hono } from "hono";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import type { AppBindings } from "./lib/http.js";
import { createPrisma } from "./lib/prisma.js";
import { AIService } from "./services/ai/ai-service.js";
import { createTransport } from "./services/ai/transport.js";

type WorkerBindings = Record<string, unknown> & { DB: D1Database };

const apps = new WeakMap<D1Database, Hono<AppBindings>>();

function getApp(bindings: WorkerBindings): Hono<AppBindings> {
  const cached = apps.get(bindings.DB);
  if (cached) return cached;

  const env = loadEnv(bindings);
  const db = createPrisma(bindings.DB);
  const ai = new AIService(env, createTransport(env), db);
  const app = createApp({ env, db, d1: bindings.DB, ai });
  apps.set(bindings.DB, app);
  return app;
}

export default {
  async fetch(request: Request, bindings: WorkerBindings): Promise<Response> {
    return getApp(bindings).fetch(request);
  },
};
