import { NextResponse } from "next/server";
import {
  MAX_TAG_LENGTH,
  addTag,
  candidateBelongsToCompany,
  listTags,
  normalizeTag,
} from "../../../../../../../src/modules/candidates";
import { EDITORS, caller, forbidUnless } from "../../../../../src/access";
import { recordAudit } from "../../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface AddTagBody {
  tag?: unknown;
}

function candidateNotFound(): NextResponse {
  return NextResponse.json(
    { error: { code: "NOT_FOUND", message: "candidate not found" } },
    { status: 404 },
  );
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!(await candidateBelongsToCompany(id, companyId))) {
    return candidateNotFound();
  }

  return NextResponse.json({ tags: await listTags(id, companyId) });
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  // A JSON body of literally `null` parses fine, so fall back to {} for it too.
  const body = ((await request.json().catch(() => null)) ?? {}) as AddTagBody;
  const { tag } = body;

  if (typeof tag !== "string") {
    return NextResponse.json({ error: { code: "VALIDATION", message: "tag is required" } }, { status: 400 });
  }

  const normalized = normalizeTag(tag);
  if (normalized === null) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: `tag must be 1 to ${MAX_TAG_LENGTH} characters` } },
      { status: 400 },
    );
  }

  if (!(await candidateBelongsToCompany(id, companyId))) {
    return candidateNotFound();
  }

  await addTag(id, companyId, normalized);
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "candidate.tag_add",
    entityType: "candidate",
    entityId: id,
    details: { tag: normalized },
  });
  return NextResponse.json({ tag: normalized }, { status: 201 });
}
