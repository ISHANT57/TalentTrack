import { NextResponse } from "next/server";
import { candidateBelongsToCompany, removeTag } from "../../../../../../../../src/modules/candidates";

interface RouteParams {
  params: Promise<{ id: string; tag: string }>;
}

// Next.js already percent-decodes dynamic params, so `tag` is used as given.
export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id, tag } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  if (!(await candidateBelongsToCompany(id, companyId))) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  await removeTag(id, companyId, tag);
  return new NextResponse(null, { status: 204 });
}
