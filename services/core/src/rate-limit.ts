import type { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { errorResponse } from "./http";

export interface LimitState {
  allowed: boolean;
  retryAfterSeconds: number;
}

// A whole number from the environment, or the fallback when it is unset or not a positive integer.
export function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// The first address in X-Forwarded-For (set by Vercel and most proxies), else X-Real-IP.
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

// Counts one hit against `key` in a fixed window and says whether it is within `limit`.
// The counter lives in Postgres so every instance of core shares it.
export async function consume(key: string, limit: number, windowSeconds: number): Promise<LimitState> {
  const result = await pool.query<{ count: number; retry_after: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 1)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2)
                    THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start <= now() - make_interval(secs => $2)
                           THEN now() ELSE rate_limits.window_start END
     RETURNING count,
       CEIL(EXTRACT(EPOCH FROM (window_start + make_interval(secs => $2) - now())))::int AS retry_after`,
    [key, windowSeconds],
  );
  // Old windows are dead weight; clearing them now and then keeps the table small.
  if (Math.random() < 0.01) {
    await pool.query("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'");
  }
  const row = result.rows[0];
  return { allowed: row.count <= limit, retryAfterSeconds: Math.max(1, row.retry_after) };
}

// Whether `key` still has room in its current window, without counting a hit.
export async function check(key: string, limit: number, windowSeconds: number): Promise<LimitState> {
  const result = await pool.query<{ count: number; retry_after: number }>(
    `SELECT count,
       CEIL(EXTRACT(EPOCH FROM (window_start + make_interval(secs => $2) - now())))::int AS retry_after
     FROM rate_limits
     WHERE key = $1 AND window_start > now() - make_interval(secs => $2)`,
    [key, windowSeconds],
  );
  const row = result.rows[0];
  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: row.count < limit, retryAfterSeconds: Math.max(1, row.retry_after) };
}

export async function reset(key: string): Promise<void> {
  await pool.query("DELETE FROM rate_limits WHERE key = $1", [key]);
}

export function tooManyRequests(state: LimitState): NextResponse {
  const response = errorResponse(429, "RATE_LIMITED", "too many requests, try again later");
  response.headers.set("Retry-After", String(state.retryAfterSeconds));
  return response;
}
