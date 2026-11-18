# Milestone 1: Local development brief

This milestone covers Topics 1 to 3 (Course Map & Git Mechanics; Modern Software Engineering, Local Development & the AI-Native Workflow; Git Internals, Testing Foundations & Continuous Integration). By the end of it, your team's repo runs on anyone's machine from a fresh clone, your GitHub history shows how you worked, and your team has fixed two reported problems and built one small feature.

Read `docs/PROJECT-BRIEF.md` first. It describes the app, how your team splits work and who merges, and how to submit a fix. All of it applies here.

Fix only what a report asks for. If you notice another problem while you work, open a GitHub issue for it and leave the code alone.

The close date is announced by email. It can move.

The milestone is marked out of 100. The working rules in the project brief are worth 30, the two reports below are worth 30, and the feature is worth 40. Each student's own mark is this mark times the number in the project brief's "Your own mark". CI must be green on `main`, and `make down && make up && make migrate && make seed && make test` must succeed in that order from a clean state, not just `make test` against whatever your database already contained.

## Task 1: report M1-R1, new teammates cannot log in

A teammate joined the team and could not get into the app.

Steps they followed:

1. Clone your team's repo.
2. Copy `.env.example` to `.env`.
3. Run `pnpm install`, then `make up`, `make migrate` and `make seed`.
4. Send `POST /auth/login` with `{"email": "admin@northwind.test", "password": "password123"}`, a seeded user.

They expected a token in the response. Instead they got an error (HTTP 500). `make up` finished and `/healthz` reported ok, so the stack looked healthy.

Your task is to find out why this happens and fix it, so a fresh clone set up exactly as above can log in with no extra step. Every value you commit must stay safe for local development, with no real secrets. 

## Task 2: report M1-R2, the applications list fails with interview details

A recruiter reported that the applications list fails when she asks for interview details. The developer who built it says it works on his laptop.

Steps to reproduce:

1. Start the stack with `make up`. All three services run in Docker Compose.
2. Log in and keep the token. This needs Task 1 fixed, so coordinate with whoever has it.
3. Send `GET /api/applications?include=interviews` with the token.

You should get the applications, each with its interviews. Instead you get an error (HTTP 500).

Your task is to find out why it fails in Docker Compose and fix it there. 

## Task 3: feature, candidate tags

Recruiters want to add tags to candidates. A tag is a short label such as "python" or "referral" that a recruiter attaches to a candidate in the app (unrelated to git tags).

A recruiter can add a tag to a candidate, see all of a candidate's tags, and remove a tag. A tag is at most 30 characters.

- `POST /api/candidates/{id}/tags` with the JSON body `{"tag": "python"}` adds the tag and returns `{"tag": "python"}`.
- `GET /api/candidates/{id}/tags` returns `{"tags": ["python", ...]}`.
- `DELETE /api/candidates/{id}/tags/{tag}` removes the tag.

Tags belong to the candidate's company, and a recruiter sees only their own company's candidates. Requests authenticate like every other `/api` endpoint, and errors use the same `{"error": {"code", "message"}}` shape as the rest of the API.

Tests you do not see check this feature. They are published after the milestone closes. This section lists everything the brief promises.

## What we're not asking for yet

This milestone does not cover module boundaries, feature flags, managed Postgres, observability, performance, or security hardening. Those belong to later milestones. Leave them as they are. Fixing one early can fail this milestone's hidden tests and cost you marks.