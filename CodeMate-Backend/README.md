# CodeMate AI — Backend

Backend API for the CodeMate AI frontend (React / TanStack Start), deployed as a Cloudflare Worker with Cloudflare D1.
TypeScript (strict, no `any`) · Hono · SQLite/D1 + Prisma · Zod · **Google Gemini** (via `@google/genai`).

```
src/
  config/env.ts            validated environment (fails fast with every problem listed)
  schemas/domain.ts        Zod mirror of the frontend's src/types/domain.ts (response typing + contract tests)
  schemas/requests.ts      Zod request schemas for every endpoint
  services/ai/             AIService for text/JSON calls, transport seam, model-output schemas
  services/*.ts            analysis, optimization(+verify), conversion, benchmark, career, live interview, roadmap, history, stats, auth
  routes/auth.ts, api.ts   HTTP layer
  middleware/              auth cookie guard, rate limiting, origin (CSRF) guard, request id
prisma/                    SQLite schema, D1 migrations, and retained PostgreSQL migration history
tests/                     integration + unit tests (Miniflare D1, fake Gemini transport)
```

## Quick start

```bash
Copy-Item .dev.vars.example .dev.vars  # add a local Gemini key and a random JWT secret
```

Set `DATABASE_URL=file:./dev.db` in the ignored `.env` for Prisma CLI tooling, then run:

```bash
npm install
npm run prisma:generate
npm run d1:migrate:local         # local Wrangler D1 only; never applies remotely
npm run dev                      # http://localhost:8787 (GET /health)
```

Tests run against an isolated Miniflare D1 database; PostgreSQL and Docker are not required:

```bash
npm test
npm run typecheck
```

`npm run build` generates Prisma Client, type-checks, and runs a Wrangler dry-run. It does not deploy or apply a remote D1 migration. Production runs on the existing Cloudflare Worker and D1 database; use `npx wrangler deploy` from this directory only when deployment is explicitly requested.

The PostgreSQL files under `prisma/migrations` are retained as source/history for the existing database backup. Only `prisma/d1-migrations` is applied to D1.

## Environment

`wrangler.jsonc` defines the `DB` binding and non-secret production defaults. Local secrets go in the ignored `.dev.vars` file; Cloudflare Worker secrets are intentionally not committed. Required runtime values: `JWT_ACCESS_SECRET` (≥32 chars), `GEMINI_API_KEY`, and `FRONTEND_ORIGIN`. `DATABASE_URL=file:./dev.db` in the ignored `.env` is for Prisma CLI tooling only; Worker requests use the D1 binding. Live voice interviews use `GEMINI_LIVE_MODEL` (defaults to `gemini-3.8-live`) and require that the key has access to Gemini Live. The backend provisions a single-use, short-lived, configuration-locked token for each authenticated call; the browser connects using Gemini Live's `v1alpha` API, and the long-lived API key never reaches the browser.
`GEMINI_MODEL` defaults to `gemini-flash-lite-latest`. All text and code-execution features use Gemini; `GEMINI_EXEC_MODEL` may select a separate Gemini model for code execution.
Google OAuth is optional: leave `GOOGLE_*` blank to disable it (`/api/auth/google` then returns 404).

## PostgreSQL snapshot import

The checked-in D1 migration creates the schema only. The verified PostgreSQL snapshot was imported into the existing remote D1 database during the migration. Keep the original PostgreSQL service and backup unchanged; do not repeat the remote import. To validate a retained snapshot against an isolated local D1 database, extract it outside the repository, then run:

```powershell
npm run d1:prepare-import -- --input <extracted-snapshot-directory> --output <path-outside-repository>\codemate-d1-import.sql
npx wrangler d1 execute codemate-db --local --file <path-outside-repository>\codemate-d1-import.sql --persist-to <local-d1-state-directory>
```

The converter verifies every archive checksum and row count, preserves all application tables in foreign-key order, and excludes only PostgreSQL's `_prisma_migrations` bookkeeping table. Use only `--local` for validation; never point this command at production D1 without an explicit migration plan and approval.

## API

All `/api/*` routes except `/api/auth/*` require the session cookie. Every error is `{ "error": { "code", "message", "details?" } }`.
The client never supplies a user id; every query is scoped by the id inside the signed access token.

| Method & path | Purpose |
|---|---|
| `POST /api/auth/signup` · `login` · `logout` · `refresh`, `GET /api/auth/me` | Email/password auth, rotating refresh tokens |
| `GET /api/auth/google` → `/google/callback` | Google OAuth (code flow + PKCE + signed state cookie) |
| `POST /api/analysis` | `Analysis` |
| `POST /api/optimization`, `POST /api/optimization/verify` | `OptimizationResult`; sandbox-executed equivalence check on 100 generated tests |
| `POST /api/conversion` | `ConversionResult` |
| `POST /api/benchmark/jobs` `{candidateId?}` · `GET/DELETE /api/benchmark/jobs/:jobId` | Start, poll, and cancel a per-user benchmark job |
| `POST /api/benchmark` `{candidateId?}` | Synchronous compatibility endpoint returning `BenchmarkResult` |
| `GET /api/history`, `GET /api/history/:id`, `POST /api/history` | Per-user history (every analysis/optimization/conversion/benchmark is auto-recorded) |
| `POST /api/career/job` | `{ analysis, skillGap, roadmap \| null }` in one call |
| `POST /api/interview/start` · `evaluate` · `report` | AI mock interview |
| `POST /api/interview/live/start` · `complete` · `abandon` | Authenticated Gemini Live call setup, transcript-based report, and session cleanup |
| `GET /api/progress?tz=Asia/Kolkata`, `GET /api/dashboard` | Aggregated from `ActivityEvent` rows only (zero for new users) |
| `POST /api/roadmap`, `GET /api/roadmap/latest`, `PATCH /api/roadmap/:roadmapId/problems/:problemId`, `PATCH /api/roadmap/:roadmapId/tasks/:taskId` | Role-, level-, and duration-personalized roadmap with dynamically sized stages and persisted task/problem completion |

### Where the real frontend types differ from the written spec (the frontend wins)
I implemented the **actual** `src/types/domain.ts`, which differs from the prompt in a few places:
`ResumeMatchRoadmap.gaps` is `{skill, have, need}`, `radar` is `{skill, resume, required}`, `categoryFocus` is `{name, value}`; `interviewPerformance` is `{session, score}` (not `date`);
`CodeHistoryItem` carries `status`, `originalComplexity`, `optimizedComplexity`, `optimizationPercent`, `evolution` (`POST /api/history` also accepts `type` as an alias for `status`);
the roadmap request accepts `preparationLevel` or `currentLevel`, plus `durationValue` and `durationUnit` (`days`, `weeks`, or `months`); legacy `weeks` requests remain supported.
Additive fields (ignored by old code): `BenchmarkResult.notes`, `DSARoadmap.id`. The frontend type `isMockData: true` must become `boolean` (done in `frontend-integration/`).

## How the AI layer works
* **`AIService`** handles text/JSON model calls; the live-interview service separately mints scoped Gemini Live tokens. Both use the server-side key, which never reaches the browser.
* **Structured output**: every JSON feature sends a JSON Schema generated from a Zod schema (`responseJsonSchema`), then validates the reply with the same Zod schema.
  Invalid output → one retry with the validation error → otherwise `502 AI_BAD_RESPONSE` with a safe message. Timeouts → `504`, provider 429 → `503`.
* **Never trusting the model for facts the server can compute**: ids are server-assigned, scores are clamped, bug line numbers are clamped to the code,
  skill levels / match score / category shares / trust score / improvement % / "overall" interview score are derived deterministically from the numbers.
* **Prompt-injection hygiene**: user code, job descriptions, resumes and answers are wrapped in tags and declared untrusted in the system prompt.
* **Verification and benchmarking run real code** using Gemini's sandboxed Python *code-execution* tool, never on this server. Only executed stdout's final JSON line is trusted; model prose is ignored.
* **Limits & observability**: per-feature token caps and timeouts, per-user requests/minute plus a rolling 24h quota, and one `AiCallLog` row per call (model, tokens, latency, cost, ok/error).
  Cost uses `GEMINI_COST_PER_MTOK_*` from env; update them to current pricing.

## Security notes
* Access JWT (HS256, 15 min) and opaque refresh token (hashed in DB) in `HttpOnly` cookies; the refresh cookie is scoped to `/api/auth`. Refresh rotates every time; presenting an already-used token revokes the whole token family.
- CORS allows `FRONTEND_ORIGIN` and this app's HTTPS Cloudflare Pages host (`codemate-ai.pages.dev`) and deployment subdomains; other origins are rejected for state-changing requests. Pages proxies `/api/*` through its Worker, so browser cookies are host-only and first-party there; direct cross-site auth requests retain `SameSite=None; Secure`, while normal same-site requests use `SameSite=Lax`.
- Google OAuth uses a validated Pages `returnTo` origin, or the validated Pages request origin when `returnTo` is absent, for its callback URI. That exact URI is stored in signed OAuth state and reused during code exchange.
* bcrypt passwords (72-byte cap enforced), constant-time-ish login (dummy compare for unknown emails), rate limits on auth, secure headers, 256 KB body cap.
* Google sign-in requires a *verified* Google email. Linking Google to an existing password account preserves its password and revokes its existing sessions
  (signup does not verify email, so a squatter could otherwise keep access).

## Known limitations (read these)
1. **Provider verification is partial.** Live interview token provisioning and a Gemini Live WebSocket response with generated interviewer audio were verified against the configured key. Text/JSON AI features and post-interview report generation are covered by tests using a fake transport; run those paths with a real key before relying on them. Most likely first-run issues: a model name your key can't use (`GEMINI_MODEL`), or a model that rejects part of the generated JSON Schema.
2. **Benchmarks and equivalence tests execute Python ports in Gemini's sandbox.** For non-Python inputs the model ports the code first, so language-specific behaviour (integer overflow, undefined behaviour) is not exercised,
   timings are indicative rather than absolute, and the script itself is model-written (a faulty script can misreport). Benchmark jobs combine first-time verification with measurement, use bounded input sizes, and flag extrapolated points individually and in `notes`.
   If you need audited results, replace `runCodeJson` calls with your own isolated runner (e.g. Firecracker/gVisor containers).
3. Gemini 2.5 "thinking" tokens count against `maxOutputTokens`; token caps are generous, and `GEMINI_THINKING_BUDGET` can cap them.
4. Rate limiting is in-memory (per process). Use a shared store (Redis) if you run several instances. The daily quota is DB-backed and counts every model call, including retries.
5. The frontend extracts selectable text from PDF resumes in the browser before sending the text for career analysis. Scanned/image-only PDFs and DOCX files are not supported.
6. No email verification or password reset yet.
7. **Metric definitions** (documented because "real" needs a definition): `bugsFixed` = critical/warning bugs reported for code that the user later optimized;
   `problemsSolved` = distinct completed roadmap problems; `problemsAttempted` = solved/flagged problems + analyses + interview answers;
   topic scores average whichever signals exist (interview answers, analysis health, roadmap completion);
   algorithm-DNA strength = mean code health of analyses using that pattern × min(1, uses/3). Streaks and the Mon–Sun chart use the `tz` query parameter (default UTC).
8. Learning-resource links are clearly labelled YouTube searches. Problem links use direct canonical URLs only after the server verifies the destination page title; otherwise the UI labels a platform-scoped search link.

## Frontend integration
`frontend-app/` and `frontend-integration/` are historical frontend snapshots, not the
production source of truth. The former is retained for reference; do not copy the latter
into the application. Their private route guards now withhold the workspace during SSR,
but product changes belong in the sibling `../CodeMate-Frontend` project.
