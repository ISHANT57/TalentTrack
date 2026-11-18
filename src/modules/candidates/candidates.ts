import { pool } from "@cps-template/shared";

export interface CandidateSummary {
  id: string;
  name: string;
  email: string;
  resume_uri: string | null;
  created_at: string;
}

export interface CandidateDetail extends CandidateSummary {
  company_id: string;
  resume_text: string;
}

export async function listCandidates(
  companyId: string | null,
  limit: number,
  offset: number,
): Promise<CandidateSummary[]> {
  const result = await pool.query<CandidateSummary>(
    "SELECT id, name, email, resume_uri, created_at FROM candidates WHERE company_id = $1 ORDER BY created_at LIMIT $2 OFFSET $3",
    [companyId, limit, offset],
  );
  return result.rows;
}

export async function createCandidate(
  companyId: string | null,
  name: string,
  email: string,
  resumeText: string | null,
): Promise<CandidateSummary> {
  const result = await pool.query<CandidateSummary>(
    `INSERT INTO candidates (company_id, name, email, resume_text)
     VALUES ($1, $2, $3, COALESCE($4, ''))
     RETURNING id, name, email, resume_uri, created_at`,
    [companyId, name, email, resumeText],
  );
  return result.rows[0];
}

// Moved as it was: this lookup does not filter by company_id. That is the
// known issue listed in CLAUDE.md and is left for its own fix.
export async function getCandidateById(id: string): Promise<CandidateDetail | undefined> {
  const result = await pool.query<CandidateDetail>(
    "SELECT id, company_id, name, email, resume_text, resume_uri, created_at FROM candidates WHERE id = $1",
    [id],
  );
  return result.rows[0];
}

// Moved as it was: `q` is placed into the SQL text. That is a known problem
// tracked in its own issue and is left for its own fix.
export async function searchCandidates(companyId: string | null, q: string): Promise<CandidateSummary[]> {
  const result = await pool.query<CandidateSummary>(
    `SELECT id, name, email, resume_uri, created_at FROM candidates
     WHERE company_id = $1
       AND (name ILIKE '%${q}%' OR email ILIKE '%${q}%' OR resume_text ILIKE '%${q}%')
     ORDER BY created_at LIMIT 50`,
    [companyId],
  );
  return result.rows;
}
