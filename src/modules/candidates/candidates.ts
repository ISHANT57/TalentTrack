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
  newestFirst = false,
): Promise<CandidateSummary[]> {
  const orderBy = newestFirst ? "created_at DESC, id" : "created_at";
  const result = await pool.query<CandidateSummary>(
    `SELECT id, name, email, resume_uri, created_at FROM candidates WHERE company_id = $1 ORDER BY ${orderBy} LIMIT $2 OFFSET $3`,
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

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only the caller's own candidates: another company's candidate, an unknown id and an id that is not a
// UUID all come back as undefined, so the route answers 404 for each.
export async function getCandidateById(
  id: string,
  companyId: string | null,
): Promise<CandidateDetail | undefined> {
  if (!UUID_PATTERN.test(id)) {
    return undefined;
  }
  const result = await pool.query<CandidateDetail>(
    `SELECT id, company_id, name, email, resume_text, resume_uri, created_at
     FROM candidates WHERE id = $1 AND company_id = $2`,
    [id, companyId],
  );
  return result.rows[0];
}

// `q` travels as a bound parameter, never inside the SQL text. The LIKE wildcards in it are escaped so
// a search for "50%" finds "50%" and not everything.
export async function searchCandidates(
  companyId: string | null,
  q: string,
  limit = 50,
  offset = 0,
): Promise<CandidateSummary[]> {
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const result = await pool.query<CandidateSummary>(
    `SELECT id, name, email, resume_uri, created_at FROM candidates
     WHERE company_id = $1
       AND (name ILIKE $2 OR email ILIKE $2 OR resume_text ILIKE $2)
     ORDER BY created_at, id LIMIT $3 OFFSET $4`,
    [companyId, pattern, limit, offset],
  );
  return result.rows;
}
