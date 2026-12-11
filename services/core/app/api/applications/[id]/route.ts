import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { EDITORS, caller, forbidUnless } from "../../../../src/access";
import { recordAudit } from "../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface PatchBody {
  stage?: unknown;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// One application with its candidate and job. An id that does not exist, is not a UUID, or
// belongs to another company is a 404, so one company cannot tell another's ids apart.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "application not found" } },
    { status: 404 },
  );
  if (!UUID_PATTERN.test(id)) {
    return notFound;
  }

  // The joins repeat the company_id match so a row from another company can never leak in.
  const result = await pool.query(
    `SELECT a.id, a.candidate_id, c.name AS candidate_name, c.email AS candidate_email,
            a.job_id, j.title AS job_title, j.status AS job_status,
            a.stage, a.created_at, a.updated_at
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
     WHERE a.id = $1 AND a.company_id = $2`,
    [id, companyId],
  );
  if (result.rowCount === 0) {
    return notFound;
  }
  return NextResponse.json(result.rows[0]);
}

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"];

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as PatchBody;
  const { stage } = body;

  if (typeof stage !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "stage is required" } },
      { status: 400 },
    );
  }

  // A stage outside the CHECK constraint would reach Postgres and come back as a 500.
  if (!STAGES.includes(stage)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: `stage must be one of: ${STAGES.join(", ")}` } },
      { status: 400 },
    );
  }

  // An id that is not a UUID would make the uuid comparison fail with a 500.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  // The CTE reads the stage before the update (locking the row), so the audit log can say
  // which stage the application moved from.
  const result = await pool.query(
    `WITH previous AS (
       SELECT id, stage FROM applications WHERE id = $2 AND company_id = $3 FOR UPDATE
     )
     UPDATE applications a SET stage = $1, updated_at = now()
     FROM previous
     WHERE a.id = previous.id
     RETURNING a.id, a.candidate_id, a.job_id, a.stage, a.created_at, a.updated_at,
               previous.stage AS previous_stage`,
    [stage, id, companyId],
  );
  const row = result.rows[0];

  if (!row) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  const { previous_stage: previousStage, ...application } = row;
  if (previousStage !== application.stage) {
    const who = caller(request);
    await recordAudit({
      companyId: who.companyId,
      actorId: who.userId,
      action: "application.stage_change",
      entityType: "application",
      entityId: application.id,
      details: { from: previousStage, to: application.stage },
    });
  }

  return NextResponse.json(application);
}
