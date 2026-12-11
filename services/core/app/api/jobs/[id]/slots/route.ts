import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { isUuid, notFound, pagination, validation } from "../../../../../src/http";
import { caller } from "../../../../../src/access";
import { recordAudit } from "../../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface CreateSlotBody {
  starts_at?: unknown;
  ends_at?: unknown;
  capacity?: unknown;
}

async function jobExists(jobId: string, companyId: string | null): Promise<boolean> {
  const result = await pool.query("SELECT 1 FROM jobs WHERE id = $1 AND company_id = $2", [jobId, companyId]);
  return (result.rowCount ?? 0) > 0;
}

// The job's interview slots with how many are already booked. A job of another company looks missing.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const { limit, offset } = pagination(new URL(request.url));

  if (!isUuid(id) || !(await jobExists(id, companyId))) {
    return notFound("job");
  }

  const result = await pool.query(
    `SELECT s.id, s.job_id, s.interviewer_id, u.email AS interviewer_email,
            s.starts_at, s.ends_at, s.capacity,
            (SELECT count(*)::int FROM interviews i
              WHERE i.slot_id = s.id AND i.company_id = s.company_id) AS booked
     FROM interview_slots s
     JOIN users u ON u.id = s.interviewer_id AND u.company_id = s.company_id
     WHERE s.job_id = $1 AND s.company_id = $2
     ORDER BY s.starts_at, s.id LIMIT $3 OFFSET $4`,
    [id, companyId, limit, offset],
  );
  return NextResponse.json(result.rows);
}

// The signed-in user becomes the slot's interviewer.
export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const interviewerId = request.headers.get("x-auth-sub");
  const body = ((await request.json().catch(() => null)) ?? {}) as CreateSlotBody;

  if (!isUuid(id) || !(await jobExists(id, companyId))) {
    return notFound("job");
  }

  const { starts_at, ends_at } = body;
  if (typeof starts_at !== "string" || typeof ends_at !== "string") {
    return validation("starts_at and ends_at are required");
  }
  const start = new Date(starts_at);
  const end = new Date(ends_at);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return validation("starts_at and ends_at must be valid dates");
  }
  if (end <= start) {
    return validation("ends_at must be after starts_at");
  }
  const capacity = body.capacity === undefined ? 1 : body.capacity;
  if (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    return validation("capacity must be a whole number from 1 to 100");
  }

  const result = await pool.query(
    `INSERT INTO interview_slots (company_id, job_id, interviewer_id, starts_at, ends_at, capacity)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, job_id, interviewer_id, starts_at, ends_at, capacity`,
    [companyId, id, interviewerId, start.toISOString(), end.toISOString(), capacity],
  );
  const slot = result.rows[0];
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "slot.create",
    entityType: "job",
    entityId: id,
    details: { slot_id: slot.id, starts_at: slot.starts_at, capacity: slot.capacity },
  });
  return NextResponse.json({ ...slot, booked: 0 }, { status: 201 });
}
