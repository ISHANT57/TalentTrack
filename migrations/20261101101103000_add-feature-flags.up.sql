-- Feature flags. svc-core's GET /flags reads this table on every request, so
-- an UPDATE here changes a flag in the running system with no redeploy.
CREATE TABLE feature_flags (
  name        text PRIMARY KEY,
  enabled     boolean NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Inserted here, not in db/seed.ts, so production, which never runs the seed,
-- has it too.
INSERT INTO feature_flags (name, enabled) VALUES ('example_flag', true);
