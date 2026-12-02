# CodeMate AI

CodeMate AI is a full-stack, AI-powered coding companion that helps developers analyze code, optimize solutions, convert between languages, benchmark performance, and prepare for technical interviews.

## Project Structure

```
CodeMate-Project/
├── CodeMate-Frontend/     # React + TanStack Router client (Vite)
│   ├── src/
│   │   ├── components/    # UI components and AppShell
│   │   ├── hooks/         # React Query hooks (useSession, etc.)
│   │   ├── routes/        # TanStack Router file-based routes
│   │   ├── services/      # API client and service functions
│   │   └── types/         # TypeScript domain types
│   ├── public/brand/      # Brand assets (codemate-symbol-v2.svg/ico)
│   └── package.json
├── CodeMate-Backend/      # Hono API server
│   ├── src/
│   │   ├── config/        # Environment validation
│   │   ├── lib/           # Prisma, errors, HTTP utilities
│   │   ├── middleware/    # Auth, rate-limit, security
│   │   ├── routes/        # Auth and API route handlers
│   │   └── services/      # Business logic, AI, auth, stats
│   ├── prisma/            # Schema and migrations
│   ├── tests/             # Vitest integration tests
│   └── package.json
└── README.md
```

## Technology Stack

**Frontend:**
- React 19, TypeScript, Vite
- TanStack Router (file-based routing) + TanStack Query
- Tailwind CSS 4, Radix UI, Lucide icons
- CodeMirror for code editing

**Backend:**
- Hono (TypeScript) on Node.js
- Prisma ORM with PostgreSQL
- JWT access tokens + opaque refresh tokens with rotation
- Google Gemini AI integration
- bcrypt for password hashing

## Features

1. **Code Analyzer** — Find patterns, complexity, and bugs in your code
2. **Solution Optimizer** — Compare alternative approaches and verify improvements
3. **Language Converter** — Translate code between supported languages
4. **Benchmark** — Measure real execution time and memory use
5. **Job Analyzer** — Map your experience to role requirements
6. **DSA Roadmap** — Build a structured, trackable preparation plan
7. **Mock Interview** — Practice with a live, adaptive AI interviewer
8. **Progress & DNA** — Review your practice and problem-solving patterns
9. **AI Developer Digital Twin** — Profile assembled from your actual work
10. **Weakness Detector** — Group defects by cause with targeted practice
11. **Code Review Simulator** — Senior-style review with inline comments
12. **Adaptive DSA Practice** — Queue ordered by your weak spots
13. **Weekly Growth Intelligence** — Week-over-week report with readiness scores
14. **History** — Track all past analyses, optimizations, and conversions

### Landing feature directory

The landing page's Features section (the `#features` anchor) lists every implemented capability,
grouped by the work it supports. Each entry links to its real route:

| Group | Capability (route) |
|-------|--------------------|
| Code intelligence | Code Analyzer (`/analyzer`), Solution Optimizer (`/optimizer`), Language Converter (`/converter`), Benchmark (`/benchmark`), History (`/history`) |
| Interview preparation | Job Analyzer (`/career`), DSA Roadmap (`/roadmap`), Mock Interview (`/interview`), Progress & DNA (`/progress`) |
| Growth intelligence | Digital Twin (`/twin`), Weakness Detector (`/twin#weaknesses`), Review Simulator (`/review`), Adaptive Practice (`/practice`), Weekly Growth Report (`/twin#weekly-growth`) |

## Authentication experience

The sign-in and sign-up screens (`/login`, `/signup`) use the same paper-and-ink design
system as the landing page: Space Grotesk headings, JetBrains Mono labels, the approved
CodeMate lockup, hairline borders and pill buttons.

After a confirmed sign-in the workspace opens straight away. A single full-screen handoff
(`src/components/app/AuthTransition.tsx`, state in `src/lib/auth-transition.ts`) plays above
the router while the dashboard mounts and starts loading underneath: the CodeMate symbol
assembles in 3D, a “Workspace ready” line appears, then the overlay lifts. It runs once per
sign-in — never on refresh, direct visits or session restoration — ignores duplicate
submits, and honours `prefers-reduced-motion`. Google sign-in returns as a full page load,
so it carries a short-lived `sessionStorage` flag and plays the same handoff once the
session is confirmed.

The only public browser routes are `/`, `/login`, and `/signup`. The complete private
workspace route tree is nested under the shared `/_app` guard:
`/dashboard`, `/analyzer`, `/optimizer`, `/converter`, `/benchmark`, `/history`,
`/career` (Job Analyzer), `/roadmap`, `/interview`, `/practice`, `/progress`, `/review`,
`/twin`, and `/settings`. The Google OAuth start and callback endpoints are public
authentication endpoints; there is no separate public workspace route.

The guard withholds the shell and child pages until `/api/auth/me` verifies the
httpOnly-cookie session. Signed-out visitors go to `/login` with a safe same-origin
return path, and successful email/password or Google sign-in returns there. Session
checks are shared through one React Query entry. Refresh requests use browser-wide
Web Locks where available to serialize refresh-token rotation across tabs; a revoked
refresh-token family also invalidates its access tokens. Network/server failures keep
private content blocked and show a retry state instead of being treated as logout.
Session expiry, logout, and account changes clear cached private queries.

All `/api/*` responses are marked `no-store`. The workspace API router applies
authentication before every route; its public exceptions are limited to explicitly
declared auth operations (`signup`, `login`, `refresh`, `logout`, Google OAuth start,
callback and status) plus the data-free `/health` endpoint. API handlers use the
verified session's user ID rather than a client-supplied identity and scope user-owned
records accordingly. `/api/auth/me` and `/api/auth/set-password` also require a valid
access session.

## Prerequisites

- Node.js 20+
- PostgreSQL 16+ (or Docker)
- Google Gemini API key
- npm or bun

## Local Setup

### Backend

1. Navigate to the backend directory:
   ```bash
   cd CodeMate-Backend
   ```
2. Copy and configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env to set DATABASE_URL, GEMINI_API_KEY, JWT_ACCESS_SECRET, etc.
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Generate Prisma client and run migrations:
   ```bash
   npm run prisma:generate
   npm run prisma:deploy
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```

### Frontend

1. Navigate to the frontend directory:
   ```bash
   cd CodeMate-Frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Environment Variables

### Backend (.env)

| Variable | Description | Required |
|----------|-------------|----------|
| NODE_ENV | Environment (development/production/test) | No (default: development) |
| PORT | Server port | No (default: 8787) |
| DATABASE_URL | PostgreSQL connection string | Yes |
| FRONTEND_ORIGIN | Frontend URL for CORS/CSRF | Yes |
| JWT_ACCESS_SECRET | JWT signing secret (min 32 chars) | Yes |
| ACCESS_TOKEN_TTL_SECONDS | Access token TTL | No (default: 900) |
| REFRESH_TOKEN_TTL_DAYS | Refresh token TTL | No (default: 30) |
| BCRYPT_ROUNDS | bcrypt cost factor | No (default: 12) |
| COOKIE_SAMESITE | Cookie SameSite policy | No (default: lax) |
| GEMINI_API_KEY | Google Gemini API key | Yes |
| GEMINI_MODEL | Gemini model name | No (default: gemini-flash-lite-latest) |
| GEMINI_LIVE_MODEL | Gemini Live model for voice interviews | No |
| AI_TIMEOUT_MS | AI request timeout | No (default: 90000) |
| GENERAL_RATE_LIMIT_PER_MIN | General rate limit | No (default: 300) |
| AUTH_RATE_LIMIT_PER_MIN | Auth rate limit | No (default: 10) |

### Frontend (.env.production)

| Variable | Description |
|----------|-------------|
| VITE_API_URL | Backend API URL for production |

## Build and Test Commands

### Backend

```bash
npm run typecheck        # TypeScript check
npm run build            # Prisma generate + TypeScript compile
npm run test             # Vitest (requires PostgreSQL)
npm run prisma:migrate   # Create new migration
npm run prisma:deploy    # Apply migrations
```

### Frontend

```bash
npm run lint             # ESLint
npm run build            # Vite + Nitro build for Cloudflare Pages
npm run build:antideploy # Vite build + prepare static output for Antideploy
npm run build:dev        # Development build
npm start                # Serve Antideploy dist/ on 0.0.0.0:$PORT (3000 if PORT is unset)
```

`npm start` runs `scripts/serve.mjs`, a dependency-free static server for the built SPA.
It binds `0.0.0.0` (override with `HOST`) and the port in `PORT`, serves hashed assets
with long-lived caching, and falls back to `index.html` so `/login` and `/dashboard`
survive a hard refresh. Container hosts such as Antideploy probe `0.0.0.0:3000`, so a
loopback-only or hard-coded port is what produces "instance refused connection".

## Database Setup

1. Start PostgreSQL (or use Docker):
   ```bash
   npm run db:up
   ```
2. Apply migrations:
   ```bash
   npm run prisma:deploy
   ```

## Google OAuth Setup

1. Create a Google Cloud OAuth 2.0 client
2. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in backend .env
3. Add the redirect URI to Google Cloud Console authorized redirect URIs

## Deployment

The application is deployed to Antideploy:
- Frontend: https://codemate-ai.antideploy.app
- Backend: https://codemateproject.antideploy.app

## Troubleshooting

- "Cannot reach Postgres for tests": Start PostgreSQL with npm run db:up or use Docker
- "Invalid environment configuration": Check .env file has all required variables
- CORS errors: Ensure FRONTEND_ORIGIN matches the frontend URL exactly
- Google OAuth disabled: Set all three Google OAuth environment variables

## Known Limitations

- Backend integration tests require a PostgreSQL instance
- Google OAuth is optional; leave blank to disable
- Gemini API key is required for all AI features
- Live voice interviews require a Gemini Live-capable API key
