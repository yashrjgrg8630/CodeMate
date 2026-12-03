import assert from "node:assert/strict";
import { test } from "node:test";
import { proxyApiRequest } from "../server/api-proxy.ts";

const backendUrl = "https://codemate-backend.rajx1110.workers.dev";

test("forwards origin and cookies and rewrites backend cookies as host-only", async () => {
  const pagesOrigin = "https://355a6170.codemate-ai.pages.dev";
  const request = new Request(
    `${pagesOrigin}/api/auth/google?returnTo=${encodeURIComponent(`${pagesOrigin}/dashboard`)}`,
    {
      headers: {
        cookie: "cm_oauth=state-cookie",
        origin: pagesOrigin,
        "cf-connecting-ip": "203.0.113.42",
      },
    },
  );
  const upstreamResponse = new Response(null, {
    status: 302,
    headers: { location: "https://accounts.google.com/o/oauth2/v2/auth" },
  });
  upstreamResponse.headers.append(
    "set-cookie",
    "cm_oauth=signed-state; Domain=codemate-backend.rajx1110.workers.dev; Path=/api/auth/google; HttpOnly; SameSite=Lax",
  );
  upstreamResponse.headers.append(
    "set-cookie",
    "cm_access=access-token; Domain=codemate-backend.rajx1110.workers.dev; Path=/; HttpOnly; Secure; SameSite=None",
  );
  let forwardedHeaders = new Headers();
  let redirectMode;
  const fetchImpl = async (_input, init) => {
    forwardedHeaders = new Headers(init.headers);
    redirectMode = init.redirect;
    return upstreamResponse;
  };

  const response = await proxyApiRequest(request, backendUrl, fetchImpl);
  const cookies = response.headers.getSetCookie();

  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(redirectMode, "manual");
  assert.equal(forwardedHeaders.get("cookie"), "cm_oauth=state-cookie");
  assert.equal(forwardedHeaders.get("origin"), pagesOrigin);
  assert.equal(forwardedHeaders.get("x-forwarded-for"), "203.0.113.42");
  assert.equal(cookies.length, 2);
  assert.doesNotMatch(cookies.join("\n"), /;\s*Domain=/i);
  assert.match(cookies.join("\n"), /Path=\/api\/auth\/google/);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("preserves API methods, query strings and request bodies", async () => {
  const request = new Request("https://codemate-ai.pages.dev/api/auth/login?source=login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "person@example.com", password: "pass" }),
  });
  let forwardedUrl = "";
  let forwardedMethod = "";
  let forwardedBody = "";
  const fetchImpl = async (input, init) => {
    forwardedUrl = String(input);
    forwardedMethod = init.method;
    forwardedBody = await new Response(init.body).text();
    return Response.json({ user: { email: "person@example.com" } });
  };

  const response = await proxyApiRequest(request, backendUrl, fetchImpl);

  assert.equal(forwardedUrl, `${backendUrl}/api/auth/login?source=login`);
  assert.equal(forwardedMethod, "POST");
  assert.deepEqual(JSON.parse(forwardedBody), {
    email: "person@example.com",
    password: "pass",
  });
  assert.equal(response.status, 200);
});
