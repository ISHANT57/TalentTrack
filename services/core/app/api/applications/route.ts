import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { listInterviewsForApplications } from "../../../../../src/modules/scheduling";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ApplicationRow {
  id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  job_id: string;
  job_title: string;
  stage: string;
  created_at: string;
  updated_at: string;
  interviews?: unknown[];
}

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const stage = url.searchParams.get("stage");
  const jobId = url.searchParams.get("job_id");
  const candidateId = url.searchParams.get("candidate_id");
  const include = url.searchParams.get("include");
  // A negative limit or offset would make Postgres fail with a 500, so keep both in range.
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  // A job_id that is not a UUID would make the uuid comparison fail with a 500.
  if (jobId !== null && !UUID_PATTERN.test(jobId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "job_id must be a valid UUID" } },
      { status: 400 },
    );
  }

  if (candidateId !== null && !UUID_PATTERN.test(candidateId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "candidate_id must be a valid UUID" } },
      { status: 400 },
    );
  }

  const params: unknown[] = [companyId];
  let where = "a.company_id = $1";
  if (stage) {
    params.push(stage);
    where += ` AND a.stage = $${params.length}`;
  }
  if (jobId) {
    params.push(jobId);
    where += ` AND a.job_id = $${params.length}`;
  }
  if (candidateId) {
    params.push(candidateId);
    where += ` AND a.candidate_id = $${params.length}`;
  }
  params.push(limit, offset);
  const limitIndex = params.length - 1;
  const offsetIndex = params.length;

  // The joins repeat the company_id match so a row from another company can never leak in.
  const result = await pool.query<ApplicationRow>(
    `SELECT a.id, a.candidate_id, c.name AS candidate_name, c.email AS candidate_email, a.job_id, j.title AS job_title,
            a.stage, a.created_at, a.updated_at
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
     WHERE ${where} ORDER BY a.created_at, a.id LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params,
  );
  const applications = result.rows;

  if (include === "interviews" && applications.length > 0) {
    const interviews = await listInterviewsForApplications(applications.map((application) => application.id));
    const byApplication = new Map<string, unknown[]>();
    for (const interview of interviews) {
      const list = byApplication.get(interview.application_id) ?? [];
      list.push(interview);
      byApplication.set(interview.application_id, list);
    }
    for (const application of applications) {
      application.interviews = byApplication.get(application.id) ?? [];
    }
  }

  return NextResponse.json(applications);
}
