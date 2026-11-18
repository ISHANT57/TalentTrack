-- Initial schema.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE companies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email          text NOT NULL UNIQUE,
  password_hash  text NOT NULL,
  role           text NOT NULL CHECK (role IN ('admin','recruiter','interviewer')),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  headcount   int NOT NULL DEFAULT 1 CHECK (headcount > 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE candidates (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name        text NOT NULL,
  email       text NOT NULL,
  resume_text text NOT NULL DEFAULT '',
  resume_uri  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE applications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id  uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  job_id        uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  stage         text NOT NULL DEFAULT 'applied'
                CHECK (stage IN ('applied','screening','interview','offer','hired','rejected')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, job_id)
);

CREATE TABLE interview_slots (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  job_id          uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  interviewer_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  capacity        int NOT NULL DEFAULT 1 CHECK (capacity > 0),
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE interviews (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  slot_id         uuid NOT NULL REFERENCES interview_slots(id) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  application_id  uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  author_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE resume_chunks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id  uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  chunk_index   int NOT NULL,
  chunk_text    text NOT NULL,
  embedding     vector(1536),
  UNIQUE (candidate_id, chunk_index)
);

CREATE TABLE tool_call_audit (
  id              bigserial PRIMARY KEY,
  actor           text NOT NULL,
  tool_name       text NOT NULL,
  arguments       jsonb NOT NULL DEFAULT '{}',
  result_summary  text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Indexes:
CREATE INDEX idx_applications_candidate ON applications(candidate_id);
CREATE INDEX idx_notes_application      ON notes(application_id);
