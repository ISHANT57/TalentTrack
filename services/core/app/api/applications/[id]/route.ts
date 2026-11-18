import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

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

  const result = await pool.query(
    `UPDATE applications SET stage = $1, updated_at = now()
     WHERE id = $2 AND company_id = $3
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [stage, id, companyId],
  );
  const application = result.rows[0];

  if (!application) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(application);
}
