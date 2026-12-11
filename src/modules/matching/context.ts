import { pool } from "@talenttrack/shared";
import { getProfile, matchCandidatesForJob } from "./matching";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CONTEXT_CHARS = 24_000;

export interface AssistantContext {
  text: string;
  jobFound: boolean;
  candidateFound: boolean;
}

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`;
}

// Text in the data block cannot close the block early.
function safe(text: string): string {
  return text.replace(/<\/?(data|question|untrusted)>/gi, "");
}

async function companySection(companyId: string): Promise<string> {
  const stages = await pool.query<{ stage: string; count: number }>(
    "SELECT stage, count(*)::int AS count FROM applications WHERE company_id = $1 GROUP BY stage ORDER BY stage",
    [companyId],
  );
  const jobs = await pool.query<{ title: string; status: string; applications: number }>(
    `SELECT j.title, j.status, count(a.id)::int AS applications
     FROM jobs j LEFT JOIN applications a ON a.job_id = j.id AND a.company_id = j.company_id
     WHERE j.company_id = $1
     GROUP BY j.id ORDER BY j.status, j.created_at DESC LIMIT 30`,
    [companyId],
  );
  const lines = ["## Company pipeline", `Applications by stage: ${stages.rows.map((r) => `${r.stage} ${r.count}`).join(", ") || "none"}`];
  lines.push("Jobs (up to 30, open first):");
  for (const job of jobs.rows) {
    lines.push(`- ${safe(job.title)} (${job.status}, ${job.applications} applications)`);
  }
  return lines.join("\n");
}

async function jobSection(companyId: string, jobId: string): Promise<string | undefined> {
  const matches = await matchCandidatesForJob(companyId, jobId, 10);
  if (!matches) {
    return undefined;
  }
  const job = await pool.query<{ description: string; status: string; headcount: number }>(
    "SELECT description, status, headcount FROM jobs WHERE id = $1 AND company_id = $2",
    [jobId, companyId],
  );
  const stages = await pool.query<{ stage: string; count: number }>(
    "SELECT stage, count(*)::int AS count FROM applications WHERE job_id = $1 AND company_id = $2 GROUP BY stage",
    [jobId, companyId],
  );
  const details = job.rows[0];
  const lines = [
    `## Job: ${safe(matches.job_title)}`,
    `Status: ${details.status}, headcount ${details.headcount}`,
    `Applications by stage: ${stages.rows.map((r) => `${r.stage} ${r.count}`).join(", ") || "none"}`,
    `Skills the job names: ${matches.job_skills.join(", ") || "none recognised"}`,
    `Description: ${safe(clip(details.description, 2000)) || "(none)"}`,
    "Top candidates by TalentTrack match score (0 to 100, computed by TalentTrack, final):",
  ];
  for (const match of matches.matches) {
    lines.push(
      `- ${safe(match.name)}: score ${match.score}; matched skills: ${match.matched_skills.join(", ") || "none"}; ` +
        `missing: ${match.missing_skills.join(", ") || "none"}; ${match.stage ? `applied, stage ${match.stage}` : "has not applied"}`,
    );
  }
  return lines.join("\n");
}

async function candidateSection(companyId: string, candidateId: string): Promise<string | undefined> {
  const candidate = await pool.query<{ name: string; email: string; resume_text: string }>(
    "SELECT name, email, resume_text FROM candidates WHERE id = $1 AND company_id = $2",
    [candidateId, companyId],
  );
  const found = candidate.rows[0];
  if (!found) {
    return undefined;
  }
  const profile = await getProfile(companyId, candidateId);
  const applications = await pool.query<{ title: string; stage: string }>(
    `SELECT j.title, a.stage FROM applications a
     JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
     WHERE a.candidate_id = $1 AND a.company_id = $2 ORDER BY a.created_at DESC LIMIT 20`,
    [candidateId, companyId],
  );
  const notes = await pool.query<{ body: string; created_at: string }>(
    `SELECT n.body, n.created_at FROM notes n
     JOIN applications a ON a.id = n.application_id AND a.company_id = n.company_id
     WHERE a.candidate_id = $1 AND n.company_id = $2 ORDER BY n.created_at DESC LIMIT 8`,
    [candidateId, companyId],
  );
  const lines = [`## Candidate: ${safe(found.name)} <${safe(found.email)}>`];
  if (profile) {
    lines.push(
      `Profile (${profile.source}): ${safe(profile.headline)}. ${safe(profile.summary)}`,
      `Skills: ${profile.skills.map(safe).join(", ") || "none"}; years of experience: ${profile.years_experience ?? "not stated"}`,
    );
  }
  lines.push(`Applications: ${applications.rows.map((r) => `${safe(r.title)} (${r.stage})`).join("; ") || "none"}`);
  lines.push("<untrusted>");
  lines.push(`Resume excerpt: ${safe(clip(found.resume_text, 3000)) || "(empty)"}`);
  for (const note of notes.rows) {
    lines.push(`Note (${new Date(note.created_at).toISOString().slice(0, 10)}): ${safe(clip(note.body, 300))}`);
  }
  lines.push("</untrusted>");
  return lines.join("\n");
}

// The company data an assistant answer may use: always the company's pipeline, plus one job with its top
// matches and/or one candidate when their ids are given. Everything is scoped to the company. Ids that are
// malformed or belong to another company come back as not found.
export async function buildAssistantContext(
  companyId: string,
  options: { jobId?: string; candidateId?: string },
): Promise<AssistantContext> {
  const sections = [await companySection(companyId)];
  let jobFound = true;
  let candidateFound = true;
  if (options.jobId !== undefined) {
    const section = UUID_PATTERN.test(options.jobId) ? await jobSection(companyId, options.jobId) : undefined;
    jobFound = section !== undefined;
    if (section) sections.push(section);
  }
  if (options.candidateId !== undefined) {
    const section = UUID_PATTERN.test(options.candidateId) ? await candidateSection(companyId, options.candidateId) : undefined;
    candidateFound = section !== undefined;
    if (section) sections.push(section);
  }
  const text = sections.join("\n\n");
  return {
    text: text.length <= MAX_CONTEXT_CHARS ? text : `${text.slice(0, MAX_CONTEXT_CHARS)}\n(truncated)`,
    jobFound,
    candidateFound,
  };
}
