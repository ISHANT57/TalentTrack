import { NextResponse } from "next/server";
import { matchCandidatesForJob } from "../../../../../../../src/modules/matching";
import { caller } from "../../../../../src/access";
import { notFound } from "../../../../../src/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// The company's best candidates for one job, best first, with a 0 to 100 score, the job's skills each
// candidate shows and lacks, and whether they already applied. Any role may read it.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const { companyId } = caller(request);
  const requested = Number(new URL(request.url).searchParams.get("limit") ?? DEFAULT_LIMIT);
  const limit = Math.min(Math.max(Number.isInteger(requested) ? requested : DEFAULT_LIMIT, 1), MAX_LIMIT);

  const result = await matchCandidatesForJob(companyId, id, limit);
  if (!result) {
    return notFound("job");
  }
  return NextResponse.json(result);
}
