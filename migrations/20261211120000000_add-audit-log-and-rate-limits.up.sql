-- Who changed what, per company. actor_id is null for actions with no signed-in user,
-- such as a public application.
CREATE TABLE audit_log (
  id           bigserial PRIMARY KEY,
  company_id   uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  actor_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  action       text NOT NULL,
  entity_type  text NOT NULL,
  entity_id    uuid,
  details      jsonb NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_company_created ON audit_log (company_id, created_at DESC, id DESC);
CREATE INDEX idx_audit_log_entity ON audit_log (company_id, entity_type, entity_id);

-- Fixed-window counters for rate limiting. They live in Postgres so every
-- instance of core (one per serverless invocation on Vercel) sees the same count.
CREATE TABLE rate_limits (
  key           text PRIMARY KEY,
  window_start  timestamptz NOT NULL,
  count         int NOT NULL
);
