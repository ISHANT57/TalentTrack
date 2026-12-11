import { NextResponse } from "next/server";
import { candidateBelongsToCompany, removeTag } from "../../../../../../../../src/modules/candidates";
import { EDITORS, caller, forbidUnless } from "../../../../../../src/access";
import { recordAudit } from "../../../../../../src/audit";

interface RouteParams {
  params: Promise<{ id: string; tag: string }>;
}

// Next.js already percent-decodes dynamic params, so `tag` is used as given.
export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id, tag } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!(await candidateBelongsToCompany(id, companyId))) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  await removeTag(id, companyId, tag);
  const who = caller(request);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "candidate.tag_remove",
    entityType: "candidate",
    entityId: id,
    details: { tag },
  });
  return new NextResponse(null, { status: 204 });
}
