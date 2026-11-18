import { NextResponse } from "next/server";
import { searchCandidates } from "../../../../../../src/modules/candidates";
import { pagination } from "../../../../src/http";

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";
  const hasLimit = url.searchParams.has("limit");
  const { limit, offset } = pagination(url);

  // Without an explicit limit the search keeps its old cap of 50 results.
  return NextResponse.json(await searchCandidates(companyId, q, hasLimit ? limit : 50, offset));
}
