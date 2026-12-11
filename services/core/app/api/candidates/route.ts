import { NextResponse } from "next/server";
import { createCandidate, listCandidates } from "../../../../../src/modules/candidates";
import { EDITORS, caller, forbidUnless } from "../../../src/access";
import { recordAudit } from "../../../src/audit";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  // A negative limit or offset would make Postgres fail with a 500, so keep both in range.
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  // Oldest first is the default; ?order=desc puts the newest candidate first.
  const newestFirst = url.searchParams.get("order") === "desc";

  return NextResponse.json(await listCandidates(companyId, limit, offset, newestFirst));
}

interface CreateCandidateBody {
  name?: unknown;
  email?: unknown;
  resume_text?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as CreateCandidateBody;
  const { name, email, resume_text } = body;

  if (typeof name !== "string" || name.length === 0 || typeof email !== "string" || email.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "name and email are required" } },
      { status: 400 },
    );
  }

  const candidate = await createCandidate(
    companyId,
    name,
    email,
    typeof resume_text === "string" ? resume_text : null,
  );
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "candidate.create",
    entityType: "candidate",
    entityId: candidate.id,
    details: { name: candidate.name },
  });
  return NextResponse.json(candidate, { status: 201 });
}
