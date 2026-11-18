DROP TABLE IF EXISTS tool_call_audit;
DROP TABLE IF EXISTS resume_chunks;
DROP TABLE IF EXISTS notes;
DROP TABLE IF EXISTS interviews;
DROP TABLE IF EXISTS interview_slots;
DROP TABLE IF EXISTS applications;
DROP TABLE IF EXISTS candidates;
DROP TABLE IF EXISTS jobs;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS companies;

-- The `vector` extension is intentionally left installed: dropping an
-- extension on the way down is unrelated to reversing this schema and is
-- riskier than leaving it enabled.
