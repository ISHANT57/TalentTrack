import { NextResponse } from "next/server";
import { getProfile, loadCandidateForAnalysis } from "../../../../../../../src/modules/matching";
import { caller } from "../../../../../src/access";
import { notFound } from "../../../../../src/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// The candidate's analysed profile. 404 "candidate not found" for an unknown, malformed or other company's
// candidate, and 404 "profile not found" for a candidate that has not been analysed yet.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const { companyId } = caller(request);

  if (!(await loadCandidateForAnalysis(companyId, id))) {
    return notFound("candidate");
  }
  const profile = await getProfile(companyId, id);
  if (!profile) {
    return notFound("profile");
  }
  return NextResponse.json(profile);
}
