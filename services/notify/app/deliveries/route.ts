import { NextResponse } from "next/server";
import { listDeliveries } from "../../../../src/modules/notifications";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  return NextResponse.json(await listDeliveries(limit));
}
