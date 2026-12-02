const API_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function getSetCookieHeaders(headers: Headers): string[] {
  const headersWithGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  const cookies = headersWithGetSetCookie.getSetCookie?.();
  if (cookies?.length) return cookies;

  const combined = headers.get("set-cookie");
  return combined ? combined.split(/,(?=\s*[^;,=]+=[^;,]*)/) : [];
}

export async function proxyApiRequest(
  request: Request,
  backendBaseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const incomingUrl = new URL(request.url);
  if (!incomingUrl.pathname.startsWith("/api/")) {
    return new Response("Not found", { status: 404 });
  }

  const method = request.method.toUpperCase();
  if (!API_METHODS.has(method)) {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: [...API_METHODS].join(", ") },
    });
  }

  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, backendBaseUrl);
  const headers = new Headers(request.headers);
  for (const header of [
    "accept-encoding",
    "connection",
    "content-length",
    "host",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "x-forwarded-for",
  ]) {
    headers.delete(header);
  }
  headers.set("origin", request.headers.get("origin") ?? incomingUrl.origin);

  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp) headers.set("x-forwarded-for", clientIp);

  const hasBody = method !== "GET" && method !== "HEAD";
  const upstream = await fetchImpl(targetUrl, {
    method,
    headers,
    ...(hasBody ? { body: await request.arrayBuffer() } : {}),
    redirect: "manual",
  });

  const responseHeaders = new Headers(upstream.headers);
  const cookies = getSetCookieHeaders(upstream.headers);
  responseHeaders.delete("set-cookie");
  for (const cookie of cookies) {
    responseHeaders.append("set-cookie", cookie.replace(/;\s*domain=[^;]*/i, ""));
  }
  responseHeaders.set("cache-control", "no-store");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
