import { NextResponse } from "next/server";
import { searchCandidates } from "../../../../../../src/modules/candidates";

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const q = new URL(request.url).searchParams.get("q") ?? "";

  return NextResponse.json(await searchCandidates(companyId, q));
}
