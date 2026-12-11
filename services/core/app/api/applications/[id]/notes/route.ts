import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { caller } from "../../../../../src/access";
import { recordAudit } from "../../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface CreateNoteBody {
  body?: unknown;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Newest first. An application that does not exist, is not a UUID, or belongs to
// another company is a 404, so one company cannot tell another's ids apart.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  // A negative limit or offset would make Postgres fail with a 500, so keep both in range.
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "application not found" } },
    { status: 404 },
  );
  if (!UUID_PATTERN.test(id)) {
    return notFound;
  }
  const application = await pool.query("SELECT 1 FROM applications WHERE id = $1 AND company_id = $2", [
    id,
    companyId,
  ]);
  if (application.rowCount === 0) {
    return notFound;
  }

  const result = await pool.query(
    `SELECT n.id, n.application_id, n.author_id, u.email AS author_email, n.body, n.created_at
     FROM notes n
     JOIN users u ON u.id = n.author_id AND u.company_id = n.company_id
     WHERE n.application_id = $1 AND n.company_id = $2
     ORDER BY n.created_at DESC, n.id DESC LIMIT $3 OFFSET $4`,
    [id, companyId, limit, offset],
  );
  return NextResponse.json(result.rows);
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const authorId = request.headers.get("x-auth-sub");
  const requestBody = (await request.json().catch(() => ({}))) as CreateNoteBody;
  const { body } = requestBody;

  if (typeof body !== "string" || body.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "body is required" } },
      { status: 400 },
    );
  }

  // An id that is not a UUID would make Postgres fail with a 500, and an application of another
  // company must not take a note, so both look like an application that does not exist.
  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "application not found" } },
    { status: 404 },
  );
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return notFound;
  }
  const application = await pool.query("SELECT 1 FROM applications WHERE id = $1 AND company_id = $2", [
    id,
    companyId,
  ]);
  if (application.rowCount === 0) {
    return notFound;
  }

  const result = await pool.query(
    `INSERT INTO notes (company_id, application_id, author_id, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, application_id, author_id, body, created_at`,
    [companyId, id, authorId, body],
  );
  const note = result.rows[0];
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "note.create",
    entityType: "application",
    entityId: id,
    details: { note_id: note.id },
  });
  return NextResponse.json(note, { status: 201 });
}
