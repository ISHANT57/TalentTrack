# CLAUDE.md

## How to run

Node 24 and pnpm. Docker must be running, and ports 3000, 3002, 3003 and 5432 must be free.

```
pnpm install
cp .env.example .env
make up        # db + core + scheduling + notify, waits for /healthz
make migrate   # runs inside the core container
make seed      # 2 companies, admins, jobs, candidates
make down      # stops everything and wipes the db volume
```

Login to check it works: `POST localhost:3000/auth/login` with `{"email":"admin@northwind.test","password":"password123"}`.
`.env` is gitignored. Never commit it. Only put local-dev values in `.env.example`.

## Test command

`make test` (same as `pnpm test`, which runs vitest). It writes `junit.xml` at the repo root. CI uploads that file as the artifact `junit`.

The tests are Supertest/fetch calls against the running stack, so run `make up && make migrate && make seed` first. Test files share one database, so they run one at a time.

Before a PR also run `pnpm lint` and `pnpm typecheck`. Full clean check: `make down && make up && make migrate && make seed && make test`.

## Directory map

- `services/core` - svc-core (3000), the only service outside callers use. Routes are `app/**/route.ts`, `proxy.ts` checks the JWT.
- `services/scheduling` - svc-scheduling (3002), interview slots and bookings. Internal, no token.
- `services/notify` - svc-notify (3003), notification log. Internal, no token.
- `packages/shared/src` - code all three share: config, pg pool, password hashing, JWT.
- `src/lib/internal-http.ts` - how core calls scheduling and notify.
- `src/modules/` - empty for now (module boundaries come in a later milestone).
- `migrations/` - SQL files for node-pg-migrate. `db/` has the migrate and seed scripts.
- `tests/` - the visible test suite. `load/` - load test scripts.
- `docs/` - project brief, milestone brief, ARCHITECTURE.md. `deployment.yml` - read by the grader.

## Conventions

- Raw `pg` with `$1, $2` parameters. No ORM and never build SQL with user input.
- Every query on a company table filters on the caller's `company_id`. Core gets it from the `x-auth-company-id` header. Another company's row must look like it does not exist (404).
- Errors are `{"error": {"code", "message"}}`. Codes: UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, VALIDATION, CONFLICT, INTERNAL. A bad client request is a 4xx, never a 5xx.
- Create endpoints return 201. Lists take `?limit=&offset=` (default 50, max 200).
- Imports inside `services/core` use the real `.ts` extension, not `.js`. One `.js` import breaks the service.
- New migration = a pair of files named by UTC time, e.g. `20261012093000000_add-x.up.sql` and `.down.sql`. Never edit a migration that already ran.
- One branch and one PR per issue, with "Closes #N". Bug fixes: a test-only commit that fails in CI first, then the fix commit. Merge commits only, no force-push.
- Commits must not carry an AI co-author line (no `Co-Authored-By: Claude` or similar). `.claude/settings.json` sets `"attribution": false`; do not remove it. You answer for every commit you push.
- Before every push run `git log origin/main..HEAD` to read the commit messages and `git diff origin/main` to read the code. A Team Lead reads the Commits tab of a PR before approving it.
- When you email the instructor about a project issue, include the team number (21), the PR number and the commit IDs.

## Do not touch

From "What you may not change" in docs/ARCHITECTURE.md:

- Makefile targets and the recipes of `up`, `down`, `migrate`, `seed`, `test`.
- The `/healthz` response shape (`{status, db, version}`, 503 when the db fails).
- Ports: core 3000 inside the container and `$PORT` on the host, scheduling 3002, notify 3003.
- `deployment.yml` keys, nesting and the `^team-\d{2}$` format for `team`.
- `make test` writing `junit.xml`, the CI artifact name `junit`, and existing test names.
- Seed fixtures: the two companies, `admin@northwind.test` and `admin@acme.test`, `password123`, 20 jobs with headcount 1, Priya Raman at Northwind, `users.password_hash`.
- The two `OTEL_*` lines in `docker-compose.yml`. Do not add them to `.env.example`.
- No privileged, host network or docker socket in `docker-compose.yml`. No host `psql`.

## Known issues

- `GET /api/candidates/:id` does not filter by `company_id`, so one company can read another's candidate.
- In `docker-compose.yml` core gets `SCHEDULING_URL` and `NOTIFY_URL` as empty strings when `.env` does not set them. `?include=interviews` returns 500 because of that (M1-R2). `NOTIFY_URL` has the same problem.
- CI sets its own `JWT_SECRET`, `SCHEDULING_URL` and `NOTIFY_URL`, so it hides config bugs that a fresh clone hits. Tests for those bugs must read the config files.
- `make backup` and `make restore` print "not implemented" and exit 1.
- `make boundaries` fails on the current tree (`no-orphans` rule on `src/lib/internal-http.ts`). Later milestone.
