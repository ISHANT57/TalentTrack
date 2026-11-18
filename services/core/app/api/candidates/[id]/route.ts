import { NextResponse } from "next/server";
import { getCandidateById } from "../../../../../../src/modules/candidates";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;

  const candidate = await getCandidateById(id);

  if (!candidate) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(candidate);
}
