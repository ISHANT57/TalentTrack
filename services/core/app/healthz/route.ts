import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

export async function GET() {
  try {
    await pool.query("SELECT 1");
    return NextResponse.json(
      { status: "ok", db: "ok", version: process.env.GIT_SHA ?? "dev" },
      { status: 200 },
    );
  } catch {
    return NextResponse.json({ status: "degraded", db: "fail" }, { status: 503 });
  }
}
