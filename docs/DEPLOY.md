# Deploying TalentTrack on Vercel

This repo has no GitHub Actions on purpose, so nothing here costs CI minutes. You connect the repository to Vercel and it builds on every push to `main`.

Production is three things: a **Postgres database**, the **core API** (a Vercel project) and the **web app** (a second Vercel project). The scheduling and notify services are not needed in production, because core uses their code as in-process modules (`src/modules`).

> These steps follow how the app is built and how the team's earlier deploy workflow worked, but a real Vercel deploy was not run from this repo, so treat the exact dashboard labels as a guide and check the first deploy.

## 1. Database

Use any Postgres 16 that supports the `vector` extension (the first migration runs `CREATE EXTENSION vector`). Neon does. Get two connection strings from the provider:

- a **pooled** one, for the running app (`DATABASE_URL`), and
- a **direct** one (session mode), for migrations (`MIGRATION_DATABASE_URL`).

Run the migrations once from your machine:

```bash
MIGRATION_DATABASE_URL='postgres://...direct...' pnpm migrate
```

Create your first real user. Do **not** run `pnpm seed` against production: it truncates every table and creates accounts that all use the password `password123`.

```bash
DATABASE_URL='postgres://...' pnpm create-user -- \
  --email you@yourcompany.com --password '<at least 10 characters>' --company "Your Company"
```

(`--role` can be `admin`, `recruiter` or `interviewer`.) Passwords are stored with salted scrypt.

If you want a demo with sample data instead, run `pnpm seed` and then `pnpm seed:demo` against a separate demo database, never against real data.

## 2. Core API (Vercel project 1)

In Vercel, add a project from this repository and set:

| Setting | Value |
| --- | --- |
| Root Directory | `services/core` |
| Include source files outside of the Root Directory | on (core imports `packages/shared` and `src/modules`) |
| Framework Preset | Next.js |
| Install Command | `pnpm install --frozen-lockfile` |
| Build Command | `pnpm --dir ../.. exec tsc -b packages/shared && pnpm build` |

`packages/shared` is consumed through its compiled `dist/` folder, so it has to be built before `next build`. The Dockerfile does the same.

Environment variables (Production):

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the pooled connection string |
| `JWT_SECRET` | a new random secret, for example `openssl rand -base64 48`. Never reuse the local one. |
| `GIT_SHA` | optional, shown by `/healthz` |
| `ANTHROPIC_API_KEY` | optional. Turns on resume analysis with Claude and the assistant. Without it, resume analysis uses the built-in extractor, the assistant answers `503 AI_UNAVAILABLE`, and job matching still works. Create a key at console.anthropic.com. |
| `ANTHROPIC_MODEL` | optional, defaults to `claude-opus-5-5` |
| `AI_REQUESTS_PER_HOUR` | optional, defaults to `60` Claude calls per company per hour. This caps your API spend. |
| `LOGIN_MAX_FAILURES`, `LOGIN_LOCKOUT_SECONDS` | optional, default `10` failed sign-ins, then a `900` second lockout |

Leave `PUBLIC_APPLY_PER_HOUR` **unset** in production so the default of 20 applications per address per hour applies. The `500` in `.env.example` is only for local development and the test suite, where every request comes from one address.

Rate limits read the client address from `X-Forwarded-For`, which Vercel sets. Behind another proxy, make sure it overwrites that header rather than passing on what the client sent.

After the deploy, `https://<core>.vercel.app/healthz` should answer `{"status":"ok","db":"ok",...}`.

## 3. Web app (Vercel project 2)

Add a second project from the same repository:

| Setting | Value |
| --- | --- |
| Root Directory | `services/web` |
| Framework Preset | Next.js |
| Install Command | `pnpm install --frozen-lockfile` |

Environment variable (Production):

| Name | Value |
| --- | --- |
| `CORE_URL` | the core project's URL, for example `https://talenttrack-core.vercel.app` (no trailing slash needed) |

The web app proxies every API call to `CORE_URL` on the server, so the browser never talks to core and no CORS setup is needed. The font (IBM Plex Sans) is downloaded during `next build`, so the build needs outbound network access, which Vercel has.

Open the web project's URL, sign in with the user you created, and `/careers` shows the public job board.

## Checklist before sharing the link

- `JWT_SECRET` is set on core and is not the local development value.
- No seeded `password123` accounts exist in the production database.
- `https://<core>.vercel.app/healthz` returns 200 and the web app signs you in.
- The session cookie is `httpOnly` and `Secure` in production (it is, when `NODE_ENV` is `production`, which Vercel sets).
- Every migration has run (`pnpm migrate` prints `No migrations to run!`). Sign-in writes to the `rate_limits` table, so it fails until the December 2026 migrations are in.
- `https://<core>.vercel.app/api/ai/status` (with a signed-in session, through the web app) says `llm_configured: true` if you set a key, and the candidate panel's **Analyse resume** shows "Read by claude-opus-5-5".
- `PUBLIC_APPLY_PER_HOUR` is not set on core.

## Updating

Push to `main`. Vercel rebuilds both projects. If a change adds a migration, run `pnpm migrate` against the production database before or right after the deploy.

Migrations only add tables, so running them **before** the push is safe: the old code ignores the new tables.

### December 2026 release (roles, audit log, rate limits, AI)

This release adds two migrations: `20261211120000000_add-audit-log-and-rate-limits` and `20261211120100000_add-candidate-profiles-and-embeddings`. Run them, then check:

```bash
MIGRATION_DATABASE_URL='postgres://...direct...' pnpm migrate
```

1. Sign in works (it needs `rate_limits`).
2. A job's panel shows **Best matches**. The first time for a company it builds every candidate's vector, which can take a few seconds; after that it is quick.
3. As an admin, `/api/audit` lists your recent actions.
4. Optional: set `ANTHROPIC_API_KEY` on core, redeploy, and try **Analyse resume** and the **Assistant** page.

Backups: `pnpm backup` and `pnpm restore` work against the local compose database only. For production, use your provider's backups (Neon keeps point-in-time history).
