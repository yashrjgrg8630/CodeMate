/**
 * Production server for the built CodeMate frontend.
 *
 * Antideploy (and any other container host) expects the app to listen on
 * 0.0.0.0 and on the port it injects as PORT; a server on 127.0.0.1 or on a
 * hard-coded port fails the platform's "is your app listening on
 * 0.0.0.0:3000?" probe. `npm run build` writes the SPA into dist/, and this
 * serves it with an index.html fallback so client routes such as /login and
 * /dashboard resolve on a hard refresh.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

const ROOT = resolve(process.env.STATIC_ROOT ?? "dist");
// The platform injects PORT. An unset, empty or non-numeric value means this
// is a manual run, so 3000 is the fallback; a real PORT always wins.
const requestedPort = Number.parseInt(process.env.PORT?.trim() ?? "", 10);
const PORT = Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 3000;
// 0.0.0.0 rather than 127.0.0.1: the platform's proxy probes the container
// from outside, so a loopback-only bind is refused.
const HOST = process.env.HOST?.trim() || "0.0.0.0";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json",
};

const shell = join(ROOT, "index.html");

function contentType(filePath) {
  return MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

function cacheControl(filePath) {
  // Vite fingerprints everything under assets/, so those can be cached hard.
  // The HTML shell must always be revalidated so a deploy is picked up.
  return filePath.startsWith(join(ROOT, "assets") + sep)
    ? "public, max-age=31536000, immutable"
    : "no-cache";
}

async function fileInfo(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() ? info : null;
  } catch {
    return null;
  }
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  res.end(body);
}

function sendFile(req, res, filePath, info) {
  res.writeHead(200, {
    "content-type": contentType(filePath),
    "content-length": info.size,
    "cache-control": cacheControl(filePath),
    "x-content-type-options": "nosniff",
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

async function handle(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8" });
    res.end("Method not allowed");
    return;
  }

  const { pathname } = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    send(res, 400, "Bad request");
    return;
  }

  const relative = normalize(decoded).replace(/^([/\\])+/, "");
  if (relative.split(/[/\\]/).includes("..")) {
    send(res, 404, "Not found");
    return;
  }
  const candidate = join(ROOT, relative);
  // Refuse anything that escapes the build output.
  if (candidate !== ROOT && !candidate.startsWith(ROOT + sep)) {
    send(res, 403, "Forbidden");
    return;
  }

  const direct = await fileInfo(candidate);
  if (direct) {
    sendFile(req, res, candidate, direct);
    return;
  }

  // A missing hashed asset is a real 404; everything else is a client route.
  if (relative.startsWith("assets/") || extname(relative)) {
    send(res, 404, "Not found");
    return;
  }

  const index = await fileInfo(
    candidate.endsWith("index.html") ? candidate : join(candidate, "index.html"),
  );
  if (index) {
    sendFile(req, res, join(candidate, "index.html"), index);
    return;
  }

  const fallback = await fileInfo(shell);
  if (!fallback) {
    send(res, 500, `No build output at ${ROOT}. Run "npm run build" first.`);
    return;
  }
  sendFile(req, res, shell, fallback);
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error("request failed", req.url, error);
    if (!res.headersSent) send(res, 500, "Internal server error");
    else res.end();
  });
});

server.listen(PORT, HOST, () => {
  const address = server.address();
  const bound = address && typeof address === "object" ? address.address : HOST;
  // Logged on boot so a platform's health check log shows the real bind.
  console.log(`CodeMate frontend listening on ${bound}:${PORT} (serving ${ROOT})`);
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
