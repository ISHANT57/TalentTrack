import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { errorResponse } from "../../../src/http";

// The signed-in user, so the frontend can show who is logged in and which company they belong to.
export async function GET(request: Request): Promise<NextResponse> {
  const userId = request.headers.get("x-auth-sub");
  const companyId = request.headers.get("x-auth-company-id");

  const result = await pool.query(
    `SELECT u.id, u.email, u.role, u.company_id, c.name AS company_name
     FROM users u JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2`,
    [userId, companyId],
  );
  if (result.rowCount === 0) {
    return errorResponse(401, "UNAUTHENTICATED", "user no longer exists");
  }
  return NextResponse.json(result.rows[0]);
}
