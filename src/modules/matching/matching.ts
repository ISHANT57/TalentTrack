import { pool } from "@talenttrack/shared";
import { EMBEDDING_VERSION, embedText, sourceHash, toPgVector } from "./embedding";
import type { ResumeFacts } from "./profile";
import { extractSkills } from "./skills";

export interface CandidateForAnalysis {
  id: string;
  name: string;
  resume_text: string;
}

export interface CandidateProfile extends ResumeFacts {
  candidate_id: string;
  source: "claude" | "heuristic";
  model: string | null;
  analyzed_at: string;
}

export interface Match {
  candidate_id: string;
  name: string;
  email: string;
  score: number;
  similarity: number;
  matched_skills: string[];
  missing_skills: string[];
  application_id: string | null;
  stage: string | null;
}

export interface JobMatches {
  job_id: string;
  job_title: string;
  job_skills: string[];
  method: string;
  matches: Match[];
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSERT_BATCH = 200;

export async function loadCandidateForAnalysis(
  companyId: string,
  candidateId: string,
): Promise<CandidateForAnalysis | undefined> {
  if (!UUID_PATTERN.test(candidateId)) {
    return undefined;
  }
  const result = await pool.query<CandidateForAnalysis>(
    "SELECT id, name, resume_text FROM candidates WHERE id = $1 AND company_id = $2",
    [candidateId, companyId],
  );
  return result.rows[0];
}

export async function getProfile(companyId: string, candidateId: string): Promise<CandidateProfile | undefined> {
  if (!UUID_PATTERN.test(candidateId)) {
    return undefined;
  }
  const result = await pool.query<CandidateProfile & { years_experience: string | null }>(
    `SELECT candidate_id, headline, summary, skills, years_experience, source, model, analyzed_at
     FROM candidate_profiles WHERE candidate_id = $1 AND company_id = $2`,
    [candidateId, companyId],
  );
  const row = result.rows[0];
  // numeric comes back from pg as a string.
  return row ? { ...row, years_experience: row.years_experience === null ? null : Number(row.years_experience) } : undefined;
}

export async function saveProfile(
  companyId: string,
  candidateId: string,
  facts: ResumeFacts,
  source: "claude" | "heuristic",
  model: string | null,
): Promise<CandidateProfile> {
  await pool.query(
    `INSERT INTO candidate_profiles (candidate_id, company_id, headline, summary, skills, years_experience, source, model, analyzed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
     ON CONFLICT (candidate_id) DO UPDATE SET
       headline = EXCLUDED.headline, summary = EXCLUDED.summary, skills = EXCLUDED.skills,
       years_experience = EXCLUDED.years_experience, source = EXCLUDED.source, model = EXCLUDED.model,
       analyzed_at = now()`,
    [candidateId, companyId, facts.headline, facts.summary, facts.skills, facts.years_experience, source, model],
  );
  const saved = await getProfile(companyId, candidateId);
  if (!saved) {
    throw new Error("candidate profile was not saved");
  }
  return saved;
}

// Builds or refreshes the vectors of every candidate in the company whose resume changed since its vector
// was made (or that has none yet). The first call for a company embeds everyone; later calls only the new.
export async function refreshCandidateEmbeddings(companyId: string): Promise<number> {
  const stale = await pool.query<{ id: string; resume_text: string }>(
    `SELECT c.id, c.resume_text FROM candidates c
     LEFT JOIN candidate_embeddings ce ON ce.candidate_id = c.id
     WHERE c.company_id = $1 AND (ce.candidate_id IS NULL OR ce.source_hash <> md5($2 || ':' || c.resume_text))`,
    [companyId, EMBEDDING_VERSION],
  );
  for (let start = 0; start < stale.rows.length; start += INSERT_BATCH) {
    const batch = stale.rows.slice(start, start + INSERT_BATCH);
    const values: string[] = [];
    const params: unknown[] = [];
    for (const row of batch) {
      params.push(row.id, companyId, toPgVector(embedText(row.resume_text)), sourceHash(row.resume_text));
      const n = params.length;
      values.push(`($${n - 3}, $${n - 2}, $${n - 1}::vector, $${n})`);
    }
    await pool.query(
      `INSERT INTO candidate_embeddings (candidate_id, company_id, embedding, source_hash)
       VALUES ${values.join(", ")}
       ON CONFLICT (candidate_id) DO UPDATE SET
         embedding = EXCLUDED.embedding, source_hash = EXCLUDED.source_hash, updated_at = now()`,
      params,
    );
  }
  return stale.rows.length;
}

function jobText(title: string, description: string): string {
  return `${title}\n${description}`;
}

// Ranks the company's candidates for one job. Returns undefined for a job that does not exist, is not a
// UUID, or belongs to another company.
//
// The score is computed here, never by a language model, so nothing written in a resume can change it:
// half is how close the resume's vector is to the job's, half is the share of the job's named skills the
// candidate shows (in the resume or in an analysed profile). A job that names no skills is ranked on
// vector similarity alone.
export async function matchCandidatesForJob(companyId: string, jobId: string, limit: number): Promise<JobMatches | undefined> {
  if (!UUID_PATTERN.test(jobId)) {
    return undefined;
  }
  const job = await pool.query<{ id: string; title: string; description: string }>(
    "SELECT id, title, description FROM jobs WHERE id = $1 AND company_id = $2",
    [jobId, companyId],
  );
  const found = job.rows[0];
  if (!found) {
    return undefined;
  }

  const text = jobText(found.title, found.description);
  await pool.query(
    `INSERT INTO job_embeddings (job_id, company_id, embedding, source_hash)
     VALUES ($1, $2, $3::vector, $4)
     ON CONFLICT (job_id) DO UPDATE SET embedding = EXCLUDED.embedding, source_hash = EXCLUDED.source_hash, updated_at = now()
     WHERE job_embeddings.source_hash <> EXCLUDED.source_hash`,
    [jobId, companyId, toPgVector(embedText(text)), sourceHash(text)],
  );
  await refreshCandidateEmbeddings(companyId);

  // Exact search inside one company: a filtered approximate index could drop good candidates, and a few
  // thousand vectors per company scan in milliseconds. Take a wider pool, then re-rank with skills.
  const pool_size = Math.max(limit * 5, 100);
  const rows = await pool.query<{
    candidate_id: string;
    name: string;
    email: string;
    resume_text: string;
    similarity: number;
    profile_skills: string[] | null;
    application_id: string | null;
    stage: string | null;
  }>(
    `SELECT c.id AS candidate_id, c.name, c.email, c.resume_text,
            (1 - (ce.embedding <=> je.embedding))::float8 AS similarity,
            cp.skills AS profile_skills, a.id AS application_id, a.stage
     FROM candidate_embeddings ce
     JOIN candidates c ON c.id = ce.candidate_id AND c.company_id = ce.company_id
     JOIN job_embeddings je ON je.job_id = $2 AND je.company_id = ce.company_id
     LEFT JOIN candidate_profiles cp ON cp.candidate_id = c.id AND cp.company_id = c.company_id
     LEFT JOIN applications a ON a.candidate_id = c.id AND a.job_id = $2 AND a.company_id = c.company_id
     WHERE ce.company_id = $1 AND c.resume_text <> ''
     ORDER BY ce.embedding <=> je.embedding, c.id
     LIMIT $3`,
    [companyId, jobId, pool_size],
  );

  const jobSkills = extractSkills(text);
  const matches: Match[] = rows.rows.map((row) => {
    const candidateSkills = new Set([
      ...extractSkills(row.resume_text),
      ...extractSkills((row.profile_skills ?? []).join(", ")),
    ]);
    const matched = jobSkills.filter((skill) => candidateSkills.has(skill));
    const missing = jobSkills.filter((skill) => !candidateSkills.has(skill));
    const similarity = Math.min(Math.max(row.similarity, 0), 1);
    // sqrt spreads the low end, where hashed vectors of short texts usually sit.
    const closeness = Math.sqrt(similarity);
    const score = jobSkills.length > 0 ? 0.5 * closeness + 0.5 * (matched.length / jobSkills.length) : closeness;
    return {
      candidate_id: row.candidate_id,
      name: row.name,
      email: row.email,
      score: Math.round(score * 100),
      similarity: Math.round(similarity * 1000) / 1000,
      matched_skills: matched,
      missing_skills: missing,
      application_id: row.application_id,
      stage: row.stage,
    };
  });
  matches.sort((a, b) => b.score - a.score || b.similarity - a.similarity || a.name.localeCompare(b.name));

  return {
    job_id: found.id,
    job_title: found.title,
    job_skills: jobSkills,
    method: "local feature-hashing embeddings (512 dimensions) and skill overlap",
    matches: matches.slice(0, limit),
  };
}
