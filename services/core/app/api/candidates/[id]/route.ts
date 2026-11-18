import { NextResponse } from "next/server";
import { getCandidateById } from "../../../../../../src/modules/candidates";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Another company's candidate looks exactly like one that does not exist.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  const candidate = await getCandidateById(id, companyId);

  if (!candidate) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(candidate);
}
