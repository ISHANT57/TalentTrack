# Milestone 2: Migrations, architecture and delivery brief

This milestone covers Topics 4 to 6 (Containerisation & Database Migrations; Architecture & the Stack Decision; Continuous Delivery & Safe Deployment). By the end of it, your team's system runs in production on a managed database, your code lives in modules, and your team has fixed five reported problems and built one small feature.

Read `docs/PROJECT-BRIEF.md` again before you start. Its working rules and its steps for submitting a fix apply here as they did in Milestone 1.

Fix only what a report asks for. If you notice another problem while you work, open a GitHub issue for it and leave the code alone.

The close date is announced by email. It can move.

The milestone is marked out of 100. The working rules are worth 30, the five reports below are worth 30, and the delivery work and the feature are worth 40. CI must be green on `main`, and `make down && make up && make migrate && make seed && make test` must succeed in that order from a clean state.

From this milestone on, the grader reads two more working rules:

- `.env.example` lists every environment variable the app reads, each with a value that is safe for local development.
- `database.postgres_major` in `deployment.yml` matches the Postgres major version of the `db` image in `docker-compose.yml`.

## Task 0: team setup (ungraded)

- Read "The leader" in `docs/PROJECT-BRIEF.md` again. It changed for this milestone.
- Choose Lead 2 onward, following its tables and its rule about leads who are on campus.
- Add a `## Team` section at the very top of `README.md`, one line per member, in this format:

  ```
  ## Team
  - (Lead 1) <member_1_name> : https://github.com/<username_1>
  - (Lead 2) <member_2_name> : https://github.com/<username_2>
  - (Lead 3) <member_3_name> : https://github.com/<username_3>
  - (Lead 4) <member_4_name> : https://github.com/<username_4>   (if team of 4)
  ```

  Lead numbers are fixed once set. Nobody edits them when one lead hands over to the next.
- It is due with this milestone. It earns no marks, and the milestone is still marked out of 100.

## Task 1: report M2-R1, a schema change cannot be undone

Before a risky deploy, the team lead asked for proof that every schema change in the repo can be undone on a database that holds data, then applied again.

Steps they followed:

1. Run `make up`, `make migrate` and `make seed`.
2. Inside the `db` container, run the `.down.sql` file of every migration in `migrations/`, newest first. Then run every `.up.sql` file, oldest first.

They expected the schema to go all the way down and come all the way back up on the seeded database. For one of the migrations that shipped with the repo, there was nothing to run.

Your task is to make every migration in the repo reversible, including the ones you did not write, so the round trip above works on a seeded database. `make migrate` rejects an applied migration whose `.up.sql` file has changed. That check is part of the starting repo, so keep it working.

## Task 2: report M2-R2, the data disappeared

A teammate wanted to bring a database that already held data up to date with the latest schema.

Steps they followed:

1. Run `make up`, `make migrate` and `make seed`.
2. Inside the `core` container, run one of the database scripts in `package.json`. Nobody on the team is sure which one it was.

They expected the data to survive. Instead every candidate, job and application was gone.

Your task is to make sure no script in `package.json` destroys data when someone runs it against a database that already holds some. Bringing a schema up to date must leave the existing rows in place.

## Task 3: report M2-R3, there is no backup

Before the move to a managed database, the team lead asked for a backup of the local database.

Steps they followed:

1. Run `make up`, `make migrate` and `make seed`.
2. Run `make backup`.

They expected a dump file under `backups/`. Instead the command printed an error and exited with a failure. `make restore` fails the same way.

Your task is to make `make backup` write a dump of the running database under `backups/`, and to make `make restore FILE=<that dump>` bring a damaged database back to what was backed up. Both commands run inside the compose `db` container, so you install nothing Postgres-related on your machine. `docs/ARCHITECTURE.md` lists both targets under "What you may not change", so keep their names and the `FILE=` argument.

## Task 4: report M2-R4, the applications list slows down as it grows

A recruiter says the applications list with interview details is slow, and gets slower the more applications they ask for at once.

Steps to reproduce:

1. Log in and keep the token.
2. Send `GET /api/applications?limit=200` with the token, then `GET /api/applications?include=interviews&limit=200`.

They expected the two to take about the same time. Instead the request with interview details is many times slower, and the gap grows with `limit`.

Your task is to make a page with interview details take about as long as the same page without them. Every application in the response still carries its interviews.

## Task 5: report M2-R5, switching a change off needs a redeploy

A recruiter asked for a newly shipped behaviour to be switched off for a day. The only way to do that was to revert the change and deploy again. `feature_flags.endpoint` in `deployment.yml` is still `null`.

Your task is to give the running system feature flags that change without a redeploy:

- Set `feature_flags.endpoint` in `deployment.yml` to the path where your flags can be read, for example `/flags`.
- `GET` on that path with no token returns HTTP 200 and a JSON object that maps each flag name to its value. The object holds at least one flag.
- A change to a flag's value takes effect in the running system with no new deployment.
- The template has no flags yet. Keep yours in a table in your database, added by a migration like any other schema change, for example a `feature_flags` table with a `name` and a `value` column. The app reads the table on each request, or caches it for a few minutes at most.
- To switch a flag, change its value in that table, for example in the Supabase table editor or the Neon SQL editor. A flags file in your repo, such as `flags.json` or `flags.yml`, does not work: changing it needs a merge to `main`, and every merge deploys. An environment variable does not work either: changing one on Railway or Vercel restarts or redeploys the app, even when GitHub shows no deployment.

## Task 6: delivery

These items are not reports, so they need no failing test first. Each still reaches `main` through a pull request.

- Your system runs in production. `production.url` in `deployment.yml` is its https URL, and `GET /healthz` there returns HTTP 200.
- Production uses a managed Postgres instance, not the compose database. Fill in `database.provider` (`supabase`, `neon` or `rds`), `database.region` and `database.postgres_major` in `deployment.yml`.
- Deploy to production twice in a row, then roll back to the previous version. The grader reads this sequence from your repo's GitHub deployments, so deploy from a GitHub Actions job that sets `environment: production`, or through a host that records each deployment on GitHub. A rollback is a revert of the second change followed by a new deploy, or a new deploy of the earlier commit. A host's rollback button may record nothing on GitHub, so it does not count on its own.
- Switch one of your flags in production without deploying. The flag window opens when the issue "M2 Task 6: flag check is running" appears in your repo, and it lasts until Milestone 2 closes. During the window, the grader reads your flags every 30 minutes, at `production.url` plus `feature_flags.endpoint` from `deployment.yml` on `main`.
  1. Finish Task 5 first. Your flags endpoint must be merged to `main`, deployed, and listed in `deployment.yml`.
  2. Change one flag's value in your database, as Task 5 describes.
  3. Keep the new value for at least 2 hours. 3 hours is safer. Merge nothing to `main` during that time. Every merge deploys, and a deployment between two reads means those reads do not count.
  4. When the grader sees the change, it opens a second issue, "M2 Task 6: flag change seen". After that you can switch the flag back.
- `make boundaries` passes. Your code lives in `src/modules/{candidates,scheduling,notifications}/`, and each module exposes only its `index.ts`. No module reaches into another module's internals, the notifications module depends on neither of the other two, and nothing calls `src/lib/internal-http` anymore.

Teams moving to a managed database most often hit these three problems:

- **Two connection strings.** In production, `DATABASE_URL` points at the provider's connection pooler in transaction mode, which does not support prepared statements. `MIGRATION_DATABASE_URL` points at session mode or a direct connection, because the migration runner needs prepared statements and advisory locks. Locally the two are identical. `make migrate` uses `DATABASE_URL` when `MIGRATION_DATABASE_URL` is unset.
- **IPv4 and IPv6.** Supabase's direct connection is IPv6 only, and its shared pooler is IPv4 only. A host that sends only IPv4 traffic cannot use the direct connection.
- **Major versions.** `pg_dump` and the server must run the same Postgres major version, or backup and restore fail. Pin the compose `db` image to the major version your provider runs.

### Where to run production

Run `core` on Railway and the database on Supabase. Neon works in place of Supabase.

Supabase:

1. Create a free project in the Mumbai region. It runs Postgres 17.
2. From the project's Connect panel, copy the Transaction pooler string for `DATABASE_URL` and the Session pooler string for `MIGRATION_DATABASE_URL`. Fill in the password, URL-encode any `@ # / % : ?` in it, and end both strings with `?sslmode=no-verify`.
3. Supabase pauses a free project after a week without traffic. Create a free job at cron-job.org that calls `<production.url>/healthz` every 8 hours.

Railway:

1. One teammate who has never had a Railway account signs up at railway.com with GitHub. The free trial gives $5 of credit for 30 days, enough to run `core` through this milestone's grading. Around 20 Nov a second teammate's trial takes over, and the Milestone 3 brief has the steps. If a teammate already has a Railway account on Hobby, or one with at least $10 of credit, use that account instead and skip the switch.
2. Create a service named `core`. Railway builds it from the root `Dockerfile`. In its settings, set the start command to `pnpm --dir services/core dev`, the healthcheck path to `/healthz`, the variables with `DATABASE_URL` as the Transaction pooler string, and a public domain on port 3000. That domain is your `production.url`.
3. Create a project token. Save it as the repository secret `RAILWAY_TOKEN`, and save the Session pooler string as `MIGRATION_DATABASE_URL`.

Deploy from a GitHub Actions workflow on every push to `main`. Its job sets `environment: production`, runs `pnpm migrate`, then runs `railway up --ci --service core`. The grader counts only the deploys that this job records on GitHub, so a deploy from the Railway dashboard or a laptop does not count.

## Task 7: feature, open and closed jobs

Recruiters want to close a job once it is filled or cancelled, and to reopen it if plans change. The jobs list should show which jobs are still open.

Every job has a status, `open` or `closed`. Jobs that exist today and jobs created from now on start `open`.

- `PATCH /api/jobs/{id}` with the JSON body `{"status": "closed"}` or `{"status": "open"}` sets the status and returns the job, including its `status`.
- `GET /api/jobs` includes `status` on every job. `GET /api/jobs?status=open` returns only open jobs, and `?status=closed` returns only closed jobs. Pagination works as before.

A recruiter can change only their own company's jobs. Requests authenticate like every other `/api` endpoint, and errors use the same `{"error": {"code", "message"}}` shape as the rest of the API.

Tests you do not see check this feature. They are published after the milestone closes. This section lists everything the brief promises.

## What we're not asking for yet

This milestone does not cover load, tracing, security hardening or the matching service. Those belong to Milestone 3. Leave them as they are. Fixing one early can fail this milestone's hidden tests and cost you marks. Your production system does not have to survive heavy load or an attacker yet.
