import { pool } from "@cps-template/shared";

export interface Interview {
  id: string;
  company_id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
}

const INTERVIEW_COLUMNS = "id, company_id, application_id, slot_id, created_at";

// One query for a whole page of applications, so callers do not loop.
export async function listInterviewsForApplications(applicationIds: string[]): Promise<Interview[]> {
  const result = await pool.query<Interview>(
    `SELECT ${INTERVIEW_COLUMNS}
     FROM interviews WHERE application_id = ANY($1::uuid[]) ORDER BY created_at`,
    [applicationIds],
  );
  return result.rows;
}

export async function listInterviewsForApplication(applicationId: string | null): Promise<Interview[]> {
  const result = await pool.query<Interview>(
    `SELECT ${INTERVIEW_COLUMNS}
     FROM interviews WHERE application_id = $1 ORDER BY created_at`,
    [applicationId],
  );
  return result.rows;
}

export type BookInterviewResult =
  | { kind: "created"; interview: Pick<Interview, "id" | "application_id" | "slot_id" | "created_at"> }
  | { kind: "slot_not_found" }
  | { kind: "slot_full" };

export async function bookInterview(applicationId: string, slotId: string): Promise<BookInterviewResult> {
  const slotResult = await pool.query<{ company_id: string; capacity: number }>(
    "SELECT company_id, capacity FROM interview_slots WHERE id = $1",
    [slotId],
  );
  const slot = slotResult.rows[0];
  if (!slot) {
    return { kind: "slot_not_found" };
  }

  const countResult = await pool.query<{ count: string }>(
    "SELECT count(*) FROM interviews WHERE slot_id = $1",
    [slotId],
  );
  if (Number(countResult.rows[0].count) >= slot.capacity) {
    return { kind: "slot_full" };
  }

  const result = await pool.query(
    `INSERT INTO interviews (company_id, application_id, slot_id)
     VALUES ($1, $2, $3)
     RETURNING id, application_id, slot_id, created_at`,
    [slot.company_id, applicationId, slotId],
  );
  return { kind: "created", interview: result.rows[0] };
}
