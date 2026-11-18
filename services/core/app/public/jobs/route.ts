import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { pagination } from "../../../src/http";

// The public careers list: every open job with the name of the company that posted it. No token.
export async function GET(request: Request): Promise<NextResponse> {
  const { limit, offset } = pagination(new URL(request.url));
  const result = await pool.query(
    `SELECT j.id, j.title, j.description, j.headcount, j.created_at, c.name AS company_name
     FROM jobs j JOIN companies c ON c.id = j.company_id
     WHERE j.status = 'open'
     ORDER BY j.created_at DESC, j.id LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return NextResponse.json(result.rows);
}
