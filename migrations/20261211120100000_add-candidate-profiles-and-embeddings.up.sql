-- Structured facts about a candidate's resume, from Claude or from the built-in skill extractor.
CREATE TABLE candidate_profiles (
  candidate_id      uuid PRIMARY KEY REFERENCES candidates(id) ON DELETE CASCADE,
  company_id        uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  headline          text NOT NULL DEFAULT '',
  summary           text NOT NULL DEFAULT '',
  skills            text[] NOT NULL DEFAULT '{}',
  years_experience  numeric(4,1),
  source            text NOT NULL CHECK (source IN ('claude', 'heuristic')),
  model             text,
  analyzed_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_candidate_profiles_company ON candidate_profiles (company_id);

-- Vectors for matching candidates to jobs. source_hash is md5 of the text the vector was built from,
-- so a changed resume or job description is noticed and re-embedded.
CREATE TABLE candidate_embeddings (
  candidate_id  uuid PRIMARY KEY REFERENCES candidates(id) ON DELETE CASCADE,
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  embedding     vector(512) NOT NULL,
  source_hash   text NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_candidate_embeddings_company ON candidate_embeddings (company_id);

CREATE TABLE job_embeddings (
  job_id        uuid PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  embedding     vector(512) NOT NULL,
  source_hash   text NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
