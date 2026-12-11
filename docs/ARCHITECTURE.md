# ARCHITECTURE, TalentTrack

Three Node services share one Postgres database, and TalentTrack, a separate Next.js web app in `services/web`, is the frontend that recruiters and candidates use. The web app never touches the database. It only calls svc-core.

## Services

Each service is a Next.js app (App Router). Its Route Handlers live in `app/**/route.ts` under the service's folder.

| Service | Folder | Port | Owns |
| --- | --- | --- | --- |
| svc-core | `services/core` | `3000` in the container, published on the host at `$PORT` (default `3000`) | login and JWTs, jobs, candidates, applications, notes, the public apply form |
| svc-scheduling | `services/scheduling` | `3002` | interview slots and interview bookings |
| svc-notify | `services/notify` | `3003` | the outbound notification log, table `notify_deliveries` |
| web (TalentTrack) | `services/web` | `3001` | the recruiter app and the public careers pages; see "Frontend" below |

svc-core is the only service for outside callers. A frontend, an external client and the grader talk to svc-core and to nothing else.

svc-scheduling and svc-notify are internal and check no token, so they trust every caller. Docker Compose still publishes their ports on your machine, so the visible tests can reach them.

svc-core calls the other services over HTTP through `src/lib/internal-http.ts`, a small `fetch` wrapper. Every call is a direct HTTP request on the Compose network, with no service discovery and no message queue.

`packages/shared` holds the code all three services use: config loading, the Postgres pool, password hashing and JWT signing.

## Build and run

- The root `Dockerfile` builds one image, `talenttrack-app`, and all three services run it. The `core` service in `docker-compose.yml` builds it, and `scheduling` and `notify` reuse it with `pull_policy: never`. Each service picks its folder with `working_dir`.
- The image runs `pnpm dev`, which starts Next.js in development mode.
- The Dockerfile copies every workspace `package.json` before `pnpm install`. When you add a workspace package, add its `package.json` to that list.
- The image compiles `packages/shared` with `tsc -b`, and the services import its compiled `dist/` output.
- Imports inside `services/core` use the real `.ts` extension. Turbopack does not map a NodeNext-style `.js` specifier to its `.ts` file, and one such import breaks the whole service.

## Authentication

`POST /auth/login` returns a JWT that carries `{ sub, company_id, role }`. Every `/api/*` route needs the header `Authorization: Bearer <jwt>`.

`services/core/proxy.ts` checks the token for every `/api/*` request. It passes the claims to the route as the request headers `x-auth-sub`, `x-auth-company-id` and `x-auth-role`, and answers `401 UNAUTHENTICATED` when the token is missing or invalid.

### Roles

| Role | May |
| --- | --- |
| `admin` | everything, including `GET /api/audit` |
| `recruiter` | everything except the audit log |
| `interviewer` | read everything in the company, write notes, offer interview slots |

Creating or closing jobs, creating candidates, adding or removing tags, moving an application's stage, booking interviews and analysing resumes need `admin` or `recruiter`; anyone else gets `403 FORBIDDEN`. The check lives in `services/core/src/access.ts`.

### Audit log

Every change above, plus sign-ins and public applications, writes a row to `audit_log` (`services/core/src/audit.ts`): who, what action, which entity, and details such as a stage's `from` and `to`. Writing it is best effort: a failed audit write is logged and does not fail the request.

### Rate limits

Counters live in the `rate_limits` table, so every instance of core shares them (`services/core/src/rate-limit.ts`). The client address is the first `X-Forwarded-For` entry, which Vercel sets.

- Sign-in: after `LOGIN_MAX_FAILURES` (10) failed attempts for one address and email, every attempt is refused for `LOGIN_LOCKOUT_SECONDS` (900), even with the right password. A successful sign-in clears the count.
- Public apply: `PUBLIC_APPLY_PER_HOUR` (20) applications per address per hour.
- AI requests: `AI_REQUESTS_PER_HOUR` (60) per company.

A refused request is `429 RATE_LIMITED` with a `Retry-After` header in seconds.

## AI features

Two modules hold the AI code: `src/modules/matching` (embeddings, skills, profiles, matching, the assistant's context) and `src/modules/ai` (the Claude calls).

- **Matching** (`GET /api/jobs/:id/matches`) needs no provider and costs nothing per call. Each resume and job description is turned into a 512-dimension vector by feature hashing (words, word pairs and named skills, log-weighted) and stored with pgvector in `candidate_embeddings` and `job_embeddings`. A vector is rebuilt only when its text changes (`source_hash`). The score is half vector similarity and half the share of the job's named skills the candidate shows, computed in code. No language model takes part, so instructions written into a resume cannot change a score. Search is exact within one company, which is fast for thousands of candidates and never drops a good match the way a filtered approximate index can.
- **Resume analysis** (`POST /api/candidates/:id/analyze`) asks Claude (`claude-opus-5-5`, structured output, low effort) for a headline, summary, skills and years of experience. The resume is passed as untrusted data, and the result is cleaned before it is stored (`normalizeFacts`). Without `ANTHROPIC_API_KEY`, or when the model declines, the built-in skill extractor does the job and drops lines that try to instruct or rate (`heuristicProfile`).
- **Assistant** (`POST /api/ai/ask`) answers a question from the company's own data: its pipeline, plus one job with its top matches and/or one candidate with profile, applications, resume excerpt and recent notes. Resumes and notes are marked untrusted in the prompt, and match scores are given as final. It needs `ANTHROPIC_API_KEY`.
- Both Claude calls set the server-side fallback beta (`fallbacks: "default"`): if the model declines on a policy ground, the API retries on a fallback model in the same call, and `model` in the answer names the model that answered. Each company gets `AI_REQUESTS_PER_HOUR` Claude calls, and every call is in the audit log.

The seed includes a resume with a planted prompt injection. `tests/ai-matching.test.ts` checks that it neither raises a match score nor reaches a stored profile.

## HTTP surface

Paginated lists take `?limit=&offset=`. `limit` defaults to `50`, and the maximum is `200`.

Every error body is `{ "error": { "code", "message" } }`. `code` is one of `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `CONFLICT`, `RATE_LIMITED`, `AI_UNAVAILABLE`, `AI_ERROR` and `INTERNAL`.

### svc-core (`3000`, host port `$PORT`)

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| GET | `/healthz` | | see "Health endpoint" below |
| POST | `/auth/login` | `{email, password}` | `{token}` |
| GET | `/api/me` | | the signed-in user: `id`, `email`, `role`, `company_id`, `company_name` |
| GET | `/api/stats` | | dashboard numbers: `open_jobs`, `closed_jobs`, `candidates`, `applications`, `stages` (a count per stage), `upcoming_interviews` and `recent_applications` |
| GET | `/api/jobs` | paginated, `?status=open\|closed`, `?q=` (title), `?order=desc` (newest first) | the company's jobs |
| POST | `/api/jobs` | `{title, description?, status?, headcount?}` | `201`, the job |
| GET | `/api/jobs/:id` | | the job with `stage_counts` (a count per stage) and `application_count`; `404` for an unknown, malformed or other company's id |
| PATCH | `/api/jobs/:id` | `{status}` | the job, opened or closed |
| GET | `/api/jobs/:id/slots` | paginated | the job's interview slots, each with `interviewer_email` and `booked`; `404` for another company's job |
| POST | `/api/jobs/:id/slots` | `{starts_at, ends_at, capacity?}` | `201`, the slot; the caller becomes its interviewer |
| GET | `/api/candidates` | paginated, `?order=desc` | the company's candidates |
| POST | `/api/candidates` | `{name, email, resume_text?}` | `201`, the candidate |
| GET | `/api/candidates/:id` | | one candidate with `resume_text`; `404` for an unknown, malformed or other company's id |
| GET | `/api/candidates/search?q=` | paginated, 50 results unless `limit` is given | candidates whose name, email or resume matches `q`; `q` is a bound parameter and `%` and `_` match literally |
| GET | `/api/candidates/:id/tags` | | `{tags: []}` |
| POST | `/api/candidates/:id/tags` | `{tag}` | `201`, `{tag}` |
| DELETE | `/api/candidates/:id/tags/:tag` | | `204` |
| GET | `/api/applications` | paginated, `?stage=`, `?job_id=`, `?candidate_id=` | the company's applications, each with `candidate_name`, `candidate_email` and `job_title`; a `job_id` or `candidate_id` that is not a UUID is a `400` |
| GET | `/api/applications?include=interviews` | as above | each application also carries its interviews |
| GET | `/api/applications/:id` | | the application with `candidate_name`, `candidate_email`, `job_title` and `job_status`; `404` for an unknown, malformed or other company's application id |
| GET | `/api/applications/:id/notes` | paginated | the application's notes, newest first, each with `author_email`; `404` for an unknown, malformed or other company's application id |
| PATCH | `/api/applications/:id` | `{stage}` | the application at its new stage; `400` `VALIDATION` for a stage that is not one of the six, `404` for an unknown, malformed or other company's id |
| POST | `/api/applications/:id/notes` | `{body}` | `201`, the note; `404` for an unknown, malformed or other company's application id |
| GET | `/api/applications/:id/interviews` | | the application's interviews, each with `starts_at`, `ends_at` and `interviewer_email`; `404` for another company's application |
| POST | `/api/applications/:id/interviews` | `{slot_id}` | `201`, the interview, and an `interview_confirmation` notification for the candidate; `404` for a slot of another company or another job, `409 CONFLICT` when the slot is full or already booked by this application |
| GET | `/public/jobs` | paginated, no token | every open job of every company with `company_name` |
| GET | `/public/jobs/:id` | no token | one open job; `404` for a closed, unknown or malformed id |
| GET | `/api/audit` | paginated, `?entity_type=`, `?entity_id=`, `?action=`; admins only | the company's audit log, newest first, each entry with `actor_email` |
| GET | `/api/jobs/:id/matches` | `?limit=` (default 20, max 50) | `{job_id, job_title, job_skills, method, matches}`; each match has `score` (0 to 100), `similarity`, `matched_skills`, `missing_skills`, `application_id` and `stage`; `404` for an unknown, malformed or other company's job |
| POST | `/api/candidates/:id/analyze` | admin or recruiter | the candidate's profile: `headline`, `summary`, `skills`, `years_experience`, `source` (`claude` or `heuristic`), `model`, `fallback_reason` |
| GET | `/api/candidates/:id/profile` | | the stored profile; `404` "profile not found" before the first analysis |
| POST | `/api/ai/ask` | `{question, job_id?, candidate_id?}` | `{answer, model, job_id, candidate_id}`; `503 AI_UNAVAILABLE` without a key, `404` for another company's job or candidate, `429` past `AI_REQUESTS_PER_HOUR` |
| GET | `/api/ai/status` | | which AI features are on: `llm_configured`, `model`, `resume_analysis`, `assistant`, `matching` |
| POST | `/public/apply` | `{job_id, name, email, resume_text?}`, no token, rate limited | `201`, the application; `404` for an unknown or malformed job id, `409 CONFLICT` for a closed job, `400` for an invalid email or a resume over 50,000 characters |

An application's stage is one of `applied`, `screening`, `interview`, `offer`, `hired` and `rejected`.

### svc-scheduling (3002), internal, no token

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| GET | `/healthz` | | |
| GET | `/slots?job_id=` | | the job's interview slots |
| GET | `/interviews?application_id=` | | the application's interviews |
| POST | `/interviews` | `{application_id, slot_id}` | `201`, the interview; `409 CONFLICT` when the slot is full |

### svc-notify (3003), internal, no token

| Method | Path | Request | Response |
| --- | --- | --- | --- |
| GET | `/healthz` | | |
| POST | `/notify` | `{to, template, data}` | `201`, the row written to the delivery log |
| GET | `/deliveries?limit=` | | the newest deliveries first |

## Database

All three services connect to one Postgres instance. Each service process builds its own connection pool through `packages/shared/src/db.ts`.

`node-pg-migrate` owns the schema, and no service changes the schema outside it. `make migrate` runs `db/migrate.ts` inside the `core` container. It applies the `.up.sql` files in `migrations/` and rejects an applied migration whose `.up.sql` file has changed since it ran. Name a new migration after the current UTC time, as a pair of files such as `20261012093000000_add-job-location.up.sql` and `20261012093000000_add-job-location.down.sql`.

Application code enforces authorisation. The tables `users`, `jobs`, `candidates`, `applications`, `interview_slots`, `interviews` and `notes` each have a `company_id` column, and a query that returns their rows must filter on the caller's `company_id`. Every path to Postgres goes through one of the three services, never straight from a browser or an external client. Row Level Security stays off on every table, locally and in production.

Local development runs Postgres in Docker Compose. Production runs managed Postgres (see `docs/DEPLOY.md`).

## Frontend

TalentTrack lives in `services/web` (Next.js App Router, React, plain CSS with design tokens, no UI library). It runs on port `3001`.

- **Pages.** Behind sign in: `/` dashboard, `/jobs`, `/jobs/:id` (the stage board and the interview slots), `/candidates`, `/candidates/:id` and `/applications/:id`. Public: `/careers`, `/careers/:id` (the apply form) and `/login`.
- **No CORS, no token in the browser.** The browser only talks to the web app's own origin. `POST /api/auth/login` signs in against svc-core and stores the JWT in an `httpOnly` cookie. A catch-all route handler (`app/api/[...path]`) forwards every other `/api/*` call to svc-core with that cookie as a `Bearer` token, and `app/public/[...path]` forwards the public endpoints without one. Error bodies pass through unchanged. `proxy.ts` redirects page requests without a cookie to `/login`, and a `401` from core clears the cookie.
- **Where core is.** The `CORE_URL` environment variable, read on the server only. It defaults to `http://localhost:3000`.
- **Design.** `docs/DESIGN-SYSTEM.md` describes the tokens and components, and `services/web/app/globals.css` is where they are defined.

## What you may not change

An external grading system depends on the items below and nothing else. Everything else in this repository is yours to change over the semester, including every route, every table, every dependency and the service boundaries.

If you change one of these items, the grader cannot run your system, and every check that depends on it scores zero. If one looks wrong or inconvenient, ask the professor before you change it.

### Makefile targets

| Target | Behaviour | Exit |
| --- | --- | --- |
| `make up` | start all services and the database; block until they are ready | `0` once `/healthz` returns 200 |
| `make down` | stop and remove the containers and volumes | `0` |
| `make migrate` | apply pending migrations; running it twice changes nothing | `0` |
| `make seed` | load seed data; running it twice gives the same data (truncate, then insert) | `0` |
| `make test` | run the visible suite; write `junit.xml` at the repo root | non-zero on any failure |
| `make boundaries` | run dependency-cruiser | non-zero on any violation |
| `make backup` | dump the database to `backups/<iso8601>.sql`, through the `db` container | `0` |
| `make restore` | restore from `backups/<file>` given `FILE=`, through the `db` container | `0` |

Keep these target names and the behaviour in the table.

### Host access

Keep the recipes of `make up`, `make down`, `make migrate`, `make seed` and `make test` exactly as this repository ships them.

`docker-compose.yml` asks for no access to the machine it runs on. It uses no `privileged`, `cap_add`, `devices` or `security_opt`, sets none of `pid`, `ipc` and `network_mode` to `host`, mounts no Docker socket, and bind-mounts no path outside the repository.

If either rule is broken, the grader does not run your system, and the professor reviews it by hand.

### Health endpoint

`GET /healthz` on `$PORT`, no token.

```json
{ "status": "ok", "db": "ok", "version": "<git sha or 'dev'>" }
```

It returns `200` only when the process is listening and a `SELECT 1` round trip succeeds. Otherwise it returns `503` with `{"status":"degraded","db":"fail"}`. It never throws. Keep this response shape.

### No host database client

`make migrate` and `make seed` run inside the compose `core` container, through Node and `pg`. Every `psql` command (backup, restore, the visible tests) runs inside the compose `db` container through `docker compose exec`. You install nothing Postgres-related on your machine. A script you add follows the same pattern.

### Port convention

`svc-core` listens on `3000` inside its container, and Docker Compose publishes it on the host at `$PORT`, default `3000`. It is the only service the grader probes directly, at `localhost:$PORT`. `svc-scheduling` is `3002` and `svc-notify` is `3003`. Keep this convention.

### `deployment.yml`

`deployment.yml` sits at the repo root. Your team maintains it and fills in the values as the milestones progress, and the grader validates it against a schema. The schema is fixed: its keys, its nesting and the `^team-\d{2}$` team-name format.

```yaml
version: 1
team: team-00                     # string, ^team-\d{2}$
production:
  url: null                       # string (https URL) | null
  frontend: null
staging:
  url: null
agent:
  endpoint: null                  # path, e.g. /api/agent/query
feature_flags:
  endpoint: null                  # path; must be readable unauthenticated
database:
  provider: null                  # "supabase" | "neon" | "rds" | null
  region: null
  postgres_major: null            # int, e.g. 16, must match your compose image
```

### JUnit output

`make test` writes `junit.xml` at the repo root, and CI uploads it as an artifact named `junit`. Test node ids stay stable across the course, because the grader checks that a named test went from failing to passing over time. Renaming or reordering existing tests so that their ids change breaks that comparison.

### Seed fixtures

The grader's tests log in and look things up by these facts from `make seed`. You may add data. Do not change or remove these.

| Fixture | Value |
| --- | --- |
| companies | exactly two, `Northwind Talent` and `Acme Hiring` |
| admin logins | `admin@northwind.test` and `admin@acme.test` |
| password | `password123` for every seeded user |
| single-position jobs | 20 jobs with `headcount = 1` |
| named candidate | `Priya Raman` at Northwind, with the resume text the seed gives it |
| password column | `users.password_hash` |
| svc-scheduling | reachable at port `3002` under the compose service name `scheduling` |

### Telemetry passthrough

`docker-compose.yml` passes `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_EXPORTER_OTLP_PROTOCOL` from the environment to svc-core. The grader sets both to receive traces. Keep both lines in the compose file, and leave both out of `.env.example`.
