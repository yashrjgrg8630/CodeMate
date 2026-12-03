## Production deployment
The production frontend is the existing Cloudflare Pages project `codemate-ai` at
`https://codemate-ai.pages.dev`. The backend is the existing Cloudflare Worker
`codemate-backend` at `https://codemate-backend.rajx1110.workers.dev`, backed by the existing D1
database `codemate-db` through binding `DB`.

Deploy only to those existing Cloudflare projects when explicitly requested. Do not create another
app, change plans, import or modify production data, or remove the retained Antideploy services
unless the user explicitly authorizes that action. Keep the Pages `VITE_API_URL` production and
preview values pointed at the Worker. Never print or commit secret values, actual `.env` files,
backups, or generated data exports. Placeholder-only example templates (such as `.env.example`)
may be committed; actual `.env`, `.env.production`, and `.dev.vars` files must not be.
