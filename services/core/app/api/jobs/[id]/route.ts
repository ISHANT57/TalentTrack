import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { EDITORS, caller, forbidUnless } from "../../../../src/access";
import { recordAudit } from "../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JOB_STATUSES = ["open", "closed"];

function notFound(): NextResponse {
  return NextResponse.json(
    { error: { code: "NOT_FOUND", message: "job not found" } },
    { status: 404 },
  );
}

function validation(message: string): NextResponse {
  return NextResponse.json({ error: { code: "VALIDATION", message } }, { status: 400 });
}

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"];

// One job with how many applications sit in each stage, so a board can show its column counts
// without fetching every application.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!UUID_PATTERN.test(id)) {
    return notFound();
  }

  const job = await pool.query(
    "SELECT id, title, description, status, headcount, created_at FROM jobs WHERE id = $1 AND company_id = $2",
    [id, companyId],
  );
  if (job.rowCount === 0) {
    return notFound();
  }

  const counts = await pool.query<{ stage: string; count: number }>(
    `SELECT stage, count(*)::int AS count FROM applications
     WHERE job_id = $1 AND company_id = $2 GROUP BY stage`,
    [id, companyId],
  );
  const stageCounts: Record<string, number> = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
  for (const row of counts.rows) {
    stageCounts[row.stage] = row.count;
  }

  return NextResponse.json({
    ...job.rows[0],
    stage_counts: stageCounts,
    application_count: Object.values(stageCounts).reduce((sum, count) => sum + count, 0),
  });
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  // A malformed id can never match a job, and passing it to Postgres would raise
  // an invalid uuid error (HTTP 500), so answer 404 before the query.
  if (!UUID_PATTERN.test(id)) {
    return notFound();
  }

  // Not JSON, or JSON that is not an object (null, an array, a string), is a 400.
  const body: unknown = await request.json().catch(() => undefined);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return validation("body must be a JSON object");
  }

  const { status } = body as { status?: unknown };
  if (typeof status !== "string" || !JOB_STATUSES.includes(status)) {
    return validation("status must be 'open' or 'closed'");
  }

  // company_id in the WHERE clause makes another company's job look the same as
  // a job that does not exist.
  const result = await pool.query(
    `UPDATE jobs SET status = $1
     WHERE id = $2 AND company_id = $3
     RETURNING id, title, description, status, headcount, created_at`,
    [status, id, companyId],
  );
  const job = result.rows[0];

  if (!job) {
    return notFound();
  }

  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "job.update_status",
    entityType: "job",
    entityId: job.id,
    details: { status: job.status },
  });
  return NextResponse.json(job);
}
