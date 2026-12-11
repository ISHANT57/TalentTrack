import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { bookInterview } from "../../../../../../../src/modules/scheduling";
import { createDelivery } from "../../../../../../../src/modules/notifications";
import { errorResponse, isUuid, notFound, validation } from "../../../../../src/http";
import { EDITORS, caller, forbidUnless } from "../../../../../src/access";
import { recordAudit } from "../../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface BookBody {
  slot_id?: unknown;
}

interface ApplicationRow {
  id: string;
  job_id: string;
  job_title: string;
  candidate_name: string;
  candidate_email: string;
}

// The application, only if it belongs to the caller's company.
async function findApplication(id: string, companyId: string | null): Promise<ApplicationRow | undefined> {
  if (!isUuid(id)) {
    return undefined;
  }
  const result = await pool.query<ApplicationRow>(
    `SELECT a.id, a.job_id, j.title AS job_title, c.name AS candidate_name, c.email AS candidate_email
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
     WHERE a.id = $1 AND a.company_id = $2`,
    [id, companyId],
  );
  return result.rows[0];
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!(await findApplication(id, companyId))) {
    return notFound("application");
  }

  const result = await pool.query(
    `SELECT i.id, i.application_id, i.slot_id, i.created_at, s.starts_at, s.ends_at,
            u.email AS interviewer_email
     FROM interviews i
     JOIN interview_slots s ON s.id = i.slot_id AND s.company_id = i.company_id
     JOIN users u ON u.id = s.interviewer_id AND u.company_id = s.company_id
     WHERE i.application_id = $1 AND i.company_id = $2
     ORDER BY s.starts_at, i.id`,
    [id, companyId],
  );
  return NextResponse.json(result.rows);
}

// Book the application into one of its job's slots. The slot must belong to the same company and job,
// so a slot of another company or another job looks like a slot that does not exist.
export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = ((await request.json().catch(() => null)) ?? {}) as BookBody;

  const application = await findApplication(id, companyId);
  if (!application) {
    return notFound("application");
  }

  const { slot_id } = body;
  if (typeof slot_id !== "string" || slot_id.length === 0) {
    return validation("slot_id is required");
  }
  if (!isUuid(slot_id)) {
    return notFound("slot");
  }

  const slot = await pool.query<{ starts_at: string; ends_at: string }>(
    "SELECT starts_at, ends_at FROM interview_slots WHERE id = $1 AND company_id = $2 AND job_id = $3",
    [slot_id, companyId, application.job_id],
  );
  if (slot.rowCount === 0) {
    return notFound("slot");
  }

  const already = await pool.query("SELECT 1 FROM interviews WHERE application_id = $1 AND slot_id = $2", [
    id,
    slot_id,
  ]);
  if ((already.rowCount ?? 0) > 0) {
    return errorResponse(409, "CONFLICT", "this application is already booked into that slot");
  }

  const booked = await bookInterview(id, slot_id);
  if (booked.kind === "slot_not_found") {
    return notFound("slot");
  }
  if (booked.kind === "slot_full") {
    return errorResponse(409, "CONFLICT", "slot is full");
  }

  // The confirmation is best effort: a failed notification must not undo a booked interview.
  try {
    await createDelivery(application.candidate_email, "interview_confirmation", {
      application_id: id,
      candidate_name: application.candidate_name,
      job_title: application.job_title,
      starts_at: slot.rows[0].starts_at,
      ends_at: slot.rows[0].ends_at,
    });
  } catch {
    // Intentionally ignored.
  }

  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "interview.book",
    entityType: "application",
    entityId: id,
    details: { slot_id, starts_at: slot.rows[0].starts_at },
  });

  return NextResponse.json(
    { ...booked.interview, starts_at: slot.rows[0].starts_at, ends_at: slot.rows[0].ends_at },
    { status: 201 },
  );
}
