import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { isUuid, notFound } from "../../../../src/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// One open job for the public apply page. A closed or unknown job is a 404. No token.
export async function GET(_request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  if (!isUuid(id)) {
    return notFound("job");
  }
  const result = await pool.query(
    `SELECT j.id, j.title, j.description, j.headcount, j.created_at, c.name AS company_name
     FROM jobs j JOIN companies c ON c.id = j.company_id
     WHERE j.id = $1 AND j.status = 'open'`,
    [id],
  );
  if (result.rowCount === 0) {
    return notFound("job");
  }
  return NextResponse.json(result.rows[0]);
}
