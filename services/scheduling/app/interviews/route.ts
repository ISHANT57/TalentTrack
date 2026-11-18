import { NextResponse } from "next/server";
import {
  bookInterview,
  listInterviewsForApplication,
  listInterviewsForApplications,
} from "../../../../src/modules/scheduling";

export async function GET(request: Request): Promise<NextResponse> {
  const searchParams = new URL(request.url).searchParams;

  // Comma-separated ids: one round trip for a whole page of applications.
  const applicationIds = searchParams.get("application_ids");
  if (applicationIds !== null) {
    const ids = applicationIds.split(",").filter((id) => id.length > 0);
    return NextResponse.json(await listInterviewsForApplications(ids));
  }

  return NextResponse.json(await listInterviewsForApplication(searchParams.get("application_id")));
}

interface CreateInterviewBody {
  application_id?: unknown;
  slot_id?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as CreateInterviewBody;
  const { application_id, slot_id } = body;

  if (typeof application_id !== "string" || typeof slot_id !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "application_id and slot_id are required" } },
      { status: 400 },
    );
  }

  const result = await bookInterview(application_id, slot_id);
  if (result.kind === "slot_not_found") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "slot not found" } }, { status: 404 });
  }
  if (result.kind === "slot_full") {
    return NextResponse.json({ error: { code: "CONFLICT", message: "slot is full" } }, { status: 409 });
  }
  return NextResponse.json(result.interview, { status: 201 });
}
