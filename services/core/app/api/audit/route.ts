import { NextResponse } from "next/server";
import { pool } from "@talenttrack/shared";
import { ADMINS, forbidUnless } from "../../../src/access";
import { isUuid, pagination, validation } from "../../../src/http";

// The company's audit log, newest first. Admins only.
// Filters: ?entity_type=, ?entity_id=, ?action=, plus ?limit= and ?offset=.
export async function GET(request: Request): Promise<NextResponse> {
  const forbidden = forbidUnless(request, ADMINS);
  if (forbidden) {
    return forbidden;
  }
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const { limit, offset } = pagination(url);

  const entityType = url.searchParams.get("entity_type");
  const entityId = url.searchParams.get("entity_id");
  const action = url.searchParams.get("action");
  if (entityType !== null && (entityType.length === 0 || entityType.length > 50)) {
    return validation("entity_type must be 1 to 50 characters");
  }
  if (entityId !== null && !isUuid(entityId)) {
    return validation("entity_id must be a valid UUID");
  }
  if (action !== null && (action.length === 0 || action.length > 100)) {
    return validation("action must be 1 to 100 characters");
  }

  const result = await pool.query(
    `SELECT a.id::text AS id, a.action, a.entity_type, a.entity_id, a.details,
            a.actor_id, u.email AS actor_email, a.created_at
     FROM audit_log a
     LEFT JOIN users u ON u.id = a.actor_id AND u.company_id = a.company_id
     WHERE a.company_id = $1
       AND ($2::text IS NULL OR a.entity_type = $2)
       AND ($3::uuid IS NULL OR a.entity_id = $3)
       AND ($4::text IS NULL OR a.action = $4)
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $5 OFFSET $6`,
    [companyId, entityType, entityId, action, limit, offset],
  );
  return NextResponse.json(result.rows);
}
