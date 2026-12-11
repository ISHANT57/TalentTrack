# CLAUDE.md

Personal project: TalentTrack, a multi-tenant applicant tracking system. There are no team or course rules here. Work however is fastest, keep `main` green, and commit as the repo owner only.

## How to run

Node 24 and pnpm. Docker must be running, and ports 3000, 3001, 3002, 3003 and 5432 must be free.

```
pnpm install
cp .env.example .env
docker compose up -d --build --wait         # db + core + scheduling + notify  (make up)
docker compose exec -T core pnpm run migrate  # make migrate
docker compose exec -T core pnpm run seed     # make seed
cd services/web && pnpm dev                 # the frontend on :3001
```

`make` is optional (not installed on Windows). On Windows set `BUILDX_BAKE_ENTITLEMENTS_FS=0` if `docker compose --build` stops on a bake permission prompt.

The compose image is built from source, so rebuild (`docker compose up -d --build`) after changing anything in `services/core`, `services/scheduling`, `services/notify`, `packages` or `src`. Login to check: `POST localhost:3000/auth/login` with `{"email":"admin@northwind.test","password":"password123"}`.

`pnpm seed:demo` (optional) gives the seed realistic names and titles. It needs `DATABASE_URL`.

## Checks

`pnpm test` (vitest, Supertest against the running stack, one file at a time because they share a database), `pnpm lint`, `pnpm typecheck`. If another project holds port 3000, run the stack with `PORT=3100` and the tests with `TEST_CORE_URL=http://localhost:3100`.

Backups: `pnpm backup` writes `backups/<timestamp>.sql`, `pnpm restore backups/<file>.sql` restores it in one transaction (`make backup` / `make restore FILE=...` call the same scripts).

For the web app, `cd services/web && pnpm build` must pass; it also type-checks.

## Directory map

- `services/web` - TalentTrack frontend (3001). `app/(app)/**` pages behind sign in, `app/careers/**` public pages, `app/api/**` and `app/public/**` proxy to core, `proxy.ts` is the page guard, `components/` shared UI, `lib/` client and server helpers, `app/globals.css` the design tokens.
- `services/core` - svc-core (3000), the only service the web app calls. Routes are `app/**/route.ts`, `proxy.ts` checks the JWT, `src/http.ts` holds small shared helpers (UUID check, error helpers, pagination).
- `services/scheduling` (3002), `services/notify` (3003) - internal, no token.
- `src/modules/` - domain code core imports: `candidates`, `scheduling`, `notifications`, `matching` (embeddings, skills, profiles, job matches, assistant context) and `ai` (Claude calls). Import only a module's `index.ts`. See "AI features" in `docs/ARCHITECTURE.md`; match scores are computed in code and must never come from the model.
- `packages/shared/src` - config, pg pool, password hashing, JWT.
- `migrations/` (node-pg-migrate SQL pairs), `db/` (migrate, seed, demo).
- `tests/` - API tests. `docs/` - architecture, design system, deploy guide, original course briefs.

## Conventions

- Raw `pg` with `$1, $2` parameters. No ORM and never build SQL from user input.
- Every query on a company table filters on the caller's `company_id` (core gets it from the `x-auth-company-id` header). Another company's row must look like it does not exist: 404.
- Errors are `{"error": {"code", "message"}}`. Codes: UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, VALIDATION, CONFLICT, RATE_LIMITED, AI_UNAVAILABLE, AI_ERROR, INTERNAL. A bad client request is a 4xx, never a 5xx (check malformed UUIDs and negative `limit`/`offset`).
- Every write route checks the role with `forbidUnless(request, EDITORS)` from `services/core/src/access.ts` (interviewers may only write notes and slots) and records what it did with `recordAudit` from `services/core/src/audit.ts`.
- Create endpoints return 201. Lists take `?limit=&offset=` (default 50, max 200).
- Imports inside `services/core` never use a `.js` extension.
- A new migration is a pair of files named by UTC time, for example `20261012093000000_add-x.up.sql` and `.down.sql`. Never edit a migration that already ran.
- Every environment variable the code reads must be listed in `.env.example` (a test checks it), with a value that is safe for local development.
- Web: use the tokens and classes from `globals.css`, handle loading, empty and error on every page, keep forms labelled with inline errors, and give every drag interaction a keyboard way to do the same thing. Check contrast in both themes before adding a colour.
- No GitHub Actions: this repo deliberately has none, to save minutes. Deploys go through Vercel directly (see `docs/DEPLOY.md`).
- Commits must not carry an AI co-author line. `.claude/settings.json` sets `"attribution": false`; do not remove it.
- Never commit `.env`.

## Known limitations

- `make boundaries` fails on `src/lib/internal-http.ts` (the `no-orphans` rule).
- The seed data uses names like "Job 7" and "Candidate 12"; `pnpm seed:demo` replaces them for demos.
- Running the tests leaves jobs, candidates and notes behind. `docker compose down -v` and a reseed gives a clean demo database.
