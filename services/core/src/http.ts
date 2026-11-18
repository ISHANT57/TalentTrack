import { NextResponse } from "next/server";

export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 200;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function notFound(what: string): NextResponse {
  return errorResponse(404, "NOT_FOUND", `${what} not found`);
}

export function validation(message: string): NextResponse {
  return errorResponse(400, "VALIDATION", message);
}

// A negative or non-numeric limit/offset would make Postgres fail with a 500, so keep both in range.
export function pagination(url: URL): { limit: number; offset: number } {
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1),
    MAX_LIMIT,
  );
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);
  return { limit, offset };
}
