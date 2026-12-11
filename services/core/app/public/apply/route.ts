import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { errorResponse, isUuid, notFound, validation } from "../../../src/http";
import { recordAudit } from "../../../src/audit";
import { clientIp, consume, positiveInt, tooManyRequests } from "../../../src/rate-limit";

interface PublicApplyBody {
  job_id?: unknown;
  name?: unknown;
  email?: unknown;
  resume_text?: unknown;
}

const MAX_NAME_LENGTH = 200;
const MAX_EMAIL_LENGTH = 320;
const MAX_RESUME_LENGTH = 50_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The public apply form needs no account, so it is limited per address to stop a
// script from filling a company's pipeline.
export async function POST(request: Request): Promise<NextResponse> {
  const perHour = positiveInt(process.env.PUBLIC_APPLY_PER_HOUR, 20);
  const limit = await consume(`apply:${clientIp(request)}`, perHour, 3600);
  if (!limit.allowed) {
    return tooManyRequests(limit);
  }

  const body = (await request.json().catch(() => ({}))) as PublicApplyBody;
  const { job_id, name, email, resume_text } = body;

  if (
    typeof job_id !== "string" ||
    job_id.length === 0 ||
    typeof name !== "string" ||
    name.trim().length === 0 ||
    typeof email !== "string" ||
    email.length === 0
  ) {
    return validation("job_id, name, and email are required");
  }
  if (name.length > MAX_NAME_LENGTH) {
    return validation(`name must be at most ${MAX_NAME_LENGTH} characters`);
  }
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return validation("email must be a valid email address");
  }
  if (resume_text !== undefined && resume_text !== null && typeof resume_text !== "string") {
    return validation("resume_text must be text");
  }
  if (typeof resume_text === "string" && resume_text.length > MAX_RESUME_LENGTH) {
    return validation(`resume_text must be at most ${MAX_RESUME_LENGTH} characters`);
  }

  // A malformed id would make Postgres fail with a 500, so it is a job that does not exist.
  if (!isUuid(job_id)) {
    return notFound("job");
  }

  const job = await pool.query<{ id: string; company_id: string; status: string }>(
    "SELECT id, company_id, status FROM jobs WHERE id = $1",
    [job_id],
  );
  const found = job.rows[0];
  if (!found) {
    return notFound("job");
  }
  if (found.status !== "open") {
    return errorResponse(409, "CONFLICT", "this job is closed and no longer takes applications");
  }
  const companyId = found.company_id;

  const candidate = await pool.query<{ id: string }>(
    `INSERT INTO candidates (company_id, name, email, resume_text)
     VALUES ($1, $2, $3, COALESCE($4, ''))
     RETURNING id`,
    [companyId, name.trim(), email.trim(), typeof resume_text === "string" ? resume_text : null],
  );

  const application = await pool.query(
    `INSERT INTO applications (company_id, candidate_id, job_id)
     VALUES ($1, $2, $3)
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [companyId, candidate.rows[0].id, job_id],
  );

  await recordAudit({
    companyId,
    actorId: null,
    action: "application.public_apply",
    entityType: "application",
    entityId: application.rows[0].id,
    details: { job_id, candidate_id: candidate.rows[0].id },
  });

  return NextResponse.json(application.rows[0], { status: 201 });
}
