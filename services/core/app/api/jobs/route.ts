import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { EDITORS, caller, forbidUnless } from "../../../src/access";
import { recordAudit } from "../../../src/audit";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const JOB_STATUSES = ["open", "closed"];

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  // A negative limit or offset would make Postgres fail with a 500, so keep both in range.
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);
  // Oldest first is the default; ?order=desc puts the newest job first.
  const newestFirst = url.searchParams.get("order") === "desc";

  // Omitted means no filter. A present status must be exactly one 'open' or
  // 'closed', so an empty value, a repeated parameter or any other value is a 400.
  const statuses = url.searchParams.getAll("status");
  let status: string | null = null;
  if (statuses.length > 0) {
    if (statuses.length > 1 || !JOB_STATUSES.includes(statuses[0])) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "status must be 'open' or 'closed'" } },
        { status: 400 },
      );
    }
    status = statuses[0];
  }

  // ?q= matches the title. It travels as a bound parameter and its LIKE wildcards are escaped.
  const q = url.searchParams.get("q")?.trim() ?? "";
  const titlePattern = q.length > 0 ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null;

  const orderBy = newestFirst ? "created_at DESC, id" : "created_at";
  const result = await pool.query(
    `SELECT id, title, description, status, headcount, created_at FROM jobs
     WHERE company_id = $1 AND ($4::text IS NULL OR status = $4) AND ($5::text IS NULL OR title ILIKE $5)
     ORDER BY ${orderBy} LIMIT $2 OFFSET $3`,
    [companyId, limit, offset, status, titlePattern],
  );
  return NextResponse.json(result.rows);
}

interface CreateJobBody {
  title?: unknown;
  description?: unknown;
  status?: unknown;
  headcount?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as CreateJobBody;
  const { title, description, status, headcount } = body;

  if (typeof title !== "string" || title.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "title is required" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    `INSERT INTO jobs (company_id, title, description, status, headcount)
     VALUES ($1, $2, COALESCE($3, ''), COALESCE($4, 'open'), COALESCE($5, 1))
     RETURNING id, title, description, status, headcount, created_at`,
    [
      companyId,
      title,
      typeof description === "string" ? description : null,
      typeof status === "string" ? status : null,
      typeof headcount === "number" ? headcount : null,
    ],
  );
  const job = result.rows[0];
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "job.create",
    entityType: "job",
    entityId: job.id,
    details: { title: job.title, status: job.status },
  });
  return NextResponse.json(job, { status: 201 });
}
