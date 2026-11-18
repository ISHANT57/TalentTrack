CREATE TABLE candidate_tags (
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id  uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  tag           text NOT NULL CHECK (char_length(tag) BETWEEN 1 AND 30),
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id, tag)
);
