import { pool } from "@talenttrack/shared";
import { isUuid } from "./http";

export interface AuditEntry {
  companyId: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}

// Records one action in audit_log. It is best effort: the change it describes has
// already happened, so a failed audit write is logged and does not turn a
// successful request into an error.
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO audit_log (company_id, actor_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        entry.companyId,
        isUuid(entry.actorId) ? entry.actorId : null,
        entry.action,
        entry.entityType,
        isUuid(entry.entityId) ? entry.entityId : null,
        JSON.stringify(entry.details ?? {}),
      ],
    );
  } catch (error) {
    console.error("audit_log write failed", entry.action, error);
  }
}
