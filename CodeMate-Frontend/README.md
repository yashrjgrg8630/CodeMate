# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev -- --port 5173 --strictPort
```

## Run with the CodeMate backend

The integrated frontend calls the sibling `codemate-backend` API at `http://localhost:8787`.
Create `.env.local` in this project with:

```dotenv
VITE_API_URL=http://localhost:8787
```

In the backend project, configure the ignored `.dev.vars` with a private `JWT_ACCESS_SECRET` (at
least 32 characters) and a `GEMINI_API_KEY`, and set `DATABASE_URL=file:./dev.db` in the ignored
`.env` for Prisma CLI tooling. Apply the schema to local D1 with `npm run d1:migrate:local`, then
start it with `npm run dev`. Start this frontend in a separate terminal with
`npm run dev -- --port 5173 --strictPort`.

Open `http://localhost:5173`, then sign in or create an account. Feature requests use the
authenticated backend session and account data is persisted by the API. Resume uploads accept
`.txt`, `.md`, and selectable-text `.pdf` files up to 10 MB. PDF text is extracted in the browser;
scanned/image-only PDFs and DOCX files are not supported.

Cloudflare Pages production builds run `npm run build` from this directory with `dist` as the
output directory. Nitro detects the Pages environment, builds its SSR worker, and keeps client
assets and route handling in the same deployment. The build emits the module entry TanStack needs
during prerender preview; it does not replace the worker with static files.
Set the public build variable `VITE_API_URL` to
`https://codemate-backend.rajx1110.workers.dev` for both Production and Preview in the existing
Cloudflare Pages project. On Pages, browser API
calls stay on the Pages origin and the Nitro Worker forwards `/api/*` to this Worker, forwarding
cookies and removing the backend cookie `Domain` attribute so authentication cookies are first-party
to the Pages host.

For Google OAuth on the production Pages domain, register this exact authorized redirect URI in
Google Cloud Console:
`https://codemate-ai.pages.dev/api/auth/google/callback`
Each Pages preview hostname needs its own exact URI too; Google OAuth does not support wildcard
redirect URIs. The backend derives the callback from the validated Pages return URL and retains it
in signed OAuth state so the code exchange uses the same URI.

`npm run build:antideploy` remains only for legacy static-host compatibility; it is not the
production deployment path. The old Antideploy frontend and backend remain reachable and must not
be removed until separately approved and manually checked.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
