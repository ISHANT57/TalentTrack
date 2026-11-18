import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

// Read from Postgres on every request, with no cache, so a flag changed in the
// database takes effect without a redeploy. The path is outside /api, so
// proxy.ts asks for no token.
export async function GET(): Promise<NextResponse> {
  try {
    const result = await pool.query<{ name: string; enabled: boolean }>(
      "SELECT name, enabled FROM feature_flags ORDER BY name",
    );
    return NextResponse.json(Object.fromEntries(result.rows.map((row) => [row.name, row.enabled])));
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "could not read feature flags" } },
      { status: 500 },
    );
  }
}
