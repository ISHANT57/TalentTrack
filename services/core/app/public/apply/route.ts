import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface PublicApplyBody {
  job_id?: unknown;
  name?: unknown;
  email?: unknown;
  resume_text?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as PublicApplyBody;
  const { job_id, name, email, resume_text } = body;

  if (
    typeof job_id !== "string" ||
    job_id.length === 0 ||
    typeof name !== "string" ||
    name.length === 0 ||
    typeof email !== "string" ||
    email.length === 0
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "job_id, name, and email are required" } },
      { status: 400 },
    );
  }

  const job = await pool.query<{ id: string; company_id: string }>(
    "SELECT id, company_id FROM jobs WHERE id = $1",
    [job_id],
  );
  const companyId = job.rows[0]?.company_id;

  if (!companyId) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }

  const candidate = await pool.query<{ id: string }>(
    `INSERT INTO candidates (company_id, name, email, resume_text)
     VALUES ($1, $2, $3, COALESCE($4, ''))
     RETURNING id`,
    [companyId, name, email, typeof resume_text === "string" ? resume_text : null],
  );

  const application = await pool.query(
    `INSERT INTO applications (company_id, candidate_id, job_id)
     VALUES ($1, $2, $3)
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [companyId, candidate.rows[0].id, job_id],
  );

  return NextResponse.json(application.rows[0], { status: 201 });
}
