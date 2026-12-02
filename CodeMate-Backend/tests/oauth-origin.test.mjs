import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import { loadEnv } from "../src/config/env.ts";
import { createAuthRoutes } from "../src/routes/auth.ts";
import { MemoryRateLimiter } from "../src/middleware/rate-limit.ts";
import { AuthService } from "../src/services/auth.ts";

const clientId = "test-client.apps.googleusercontent.com";
const backendCallback = "https://codemateproject.antideploy.app/api/auth/google/callback";

function createTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://test:test@localhost:5432/codemate_test",
    FRONTEND_ORIGIN: "https://codemateproject.antideploy.app",
    JWT_ACCESS_SECRET: "oauth-origin-test-secret-that-is-long-enough",
    GEMINI_API_KEY: "test-key",
    GOOGLE_CLIENT_ID: clientId,
    GOOGLE_CLIENT_SECRET: "test-secret",
    GOOGLE_REDIRECT_URI: backendCallback,
  });
  let exchangedBody;
  const auth = new AuthService(env, {});
  const app = new Hono();
  app.route(
    "/api/auth",
    createAuthRoutes({
      env,
      auth,
      limiter: new MemoryRateLimiter(),
      fetchImpl: async (input, init) => {
        if (String(input).includes("oauth2.googleapis.com/token")) {
          exchangedBody = new URLSearchParams(String(init.body));
          return Response.json({ access_token: "test-access-token" });
        }
        return new Response("User info intentionally unavailable", {
          status: 502,
        });
      },
    }),
  );
  return {
    app,
    getExchangedBody: () => exchangedBody,
  };
}

test("Pages Origin selects and reuses the callback when returnTo is omitted", async () => {
  const origin = "https://codemate-ai.pages.dev";
  const expectedCallback = `${origin}/api/auth/google/callback`;
  const { app, getExchangedBody } = createTestApp();
  const start = await app.fetch(
    new Request(`${origin}/api/auth/google`, { headers: { origin } }),
  );
  const authorizationUrl = new URL(start.headers.get("location"));

  assert.equal(start.status, 302);
  assert.equal(authorizationUrl.searchParams.get("client_id"), clientId);
  assert.equal(
    authorizationUrl.searchParams.get("redirect_uri"),
    expectedCallback,
  );

  const state = authorizationUrl.searchParams.get("state");
  const oauthCookie = start.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .find((cookie) => cookie.startsWith("cm_oauth="));
  assert.ok(state);
  assert.ok(oauthCookie);

  const callback = await app.fetch(
    new Request(
      `${origin}/api/auth/google/callback?code=test-code&state=${encodeURIComponent(state)}`,
      { headers: { origin, cookie: oauthCookie } },
    ),
  );

  assert.equal(callback.status, 302);
  assert.equal(getExchangedBody()?.get("client_id"), clientId);
  assert.equal(getExchangedBody()?.get("redirect_uri"), expectedCallback);
});

test("untrusted Origin does not override the configured callback", async () => {
  const { app } = createTestApp();
  const response = await app.fetch(
    new Request("https://evil.example/api/auth/google", {
      headers: { origin: "https://evil.example" },
    }),
  );
  const authorizationUrl = new URL(response.headers.get("location"));

  assert.equal(response.status, 302);
  assert.equal(
    authorizationUrl.searchParams.get("redirect_uri"),
    backendCallback,
  );
});
