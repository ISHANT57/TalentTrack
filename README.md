# TalentTrack

Hiring, tracked from first application to signed offer. TalentTrack is a multi-tenant applicant tracking system: each company has its own recruiters and sees only its own data.

- **Recruiters** sign in to a dashboard, post jobs, move candidates across a stage board by dragging them, keep notes, book interviews into time slots and search every candidate.
- **Candidates** browse open roles on a public careers page and apply without an account.

It is a personal learning project, built on top of a course team project (team 21): the backend started from that team's work, and the frontend, the extra APIs and the fixes are new.

## What is in the repo

| Folder | What it is |
| --- | --- |
| `services/web` | **TalentTrack**, the Next.js frontend, on port 3001 |
| `services/core` | svc-core, the only API the frontend calls, on port 3000 |
| `services/scheduling` | svc-scheduling, interview slots and bookings, on port 3002 (internal) |
| `services/notify` | svc-notify, the notification log, on port 3003 (internal) |
| `packages/shared` | config, the Postgres pool, password hashing and JWTs |
| `src/modules` | the domain code core uses: candidates, scheduling and notifications |
| `migrations`, `db` | SQL migrations, the migration runner, the seed and the demo-data script |
| `tests` | API tests (Supertest and vitest) that run against the live stack |
| `docs` | architecture, design system and deploy guide |

Stack: Next.js 16, React 19, TypeScript, Postgres, raw `pg` with `$1` parameters (no ORM), plain CSS.

## Run it locally

You need Node 24, pnpm and Docker running. Ports 3000, 3001, 3002, 3003 and 5432 must be free.

```bash
pnpm install
cp .env.example .env

# The API, the other two services and Postgres
make up          # or: docker compose up -d --build --wait
make migrate     # or: docker compose exec -T core pnpm run migrate
make seed        # or: docker compose exec -T core pnpm run seed

# Optional: realistic names, job titles and resumes for the seeded data
pnpm seed:demo   # needs DATABASE_URL, see .env.example

# The web app
cd services/web
pnpm dev         # http://localhost:3001
```

Sign in with `admin@northwind.test` and `password123` (Northwind Talent), or `admin@acme.test` for the second company. The public careers page is at `http://localhost:3001/careers`.

`make down` stops everything and wipes the database volume. There is no `make` on Windows by default, so use the `docker compose` forms shown above.

### Tests and checks

```bash
pnpm test        # API tests, they need the stack above to be running
pnpm lint
pnpm typecheck
```

`tests/backup-restore.test.ts` runs `make`, so it fails where `make` is not installed. Everything else passes.

## How the web app talks to the API

The browser only talks to the web app. Signing in stores the JWT in an `httpOnly` cookie, and a catch-all route handler forwards every `/api/*` call to svc-core with that token. That means no CORS setup and no token in browser JavaScript. `CORE_URL` tells the web app where svc-core is. See `docs/ARCHITECTURE.md`.

## Design

Styled after recroot.io: a clean white interface, navy headings, one bright blue accent, soft tinted tiles, IBM Plex Sans, light and dark themes and WCAG AA contrast throughout. The tokens and rules are in `docs/DESIGN-SYSTEM.md`.

## Deploy

TalentTrack deploys as two Vercel projects (core and web) plus a managed Postgres, with no GitHub Actions. See `docs/DEPLOY.md`.

## Docs

- `docs/ARCHITECTURE.md`: services, authentication, every endpoint, the database and the frontend.
- `docs/DESIGN-SYSTEM.md`: colours, type, spacing, components.
- `docs/DEPLOY.md`: putting it on Vercel.
- `docs/PROJECT-BRIEF.md`, `docs/FRONTEND-BRIEF.md`, `docs/MILESTONE-*.md`: the original course briefs, kept for reference.
