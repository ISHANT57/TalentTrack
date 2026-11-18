import { pool } from "@cps-template/shared";

export interface InterviewSlot {
  id: string;
  company_id: string;
  job_id: string;
  interviewer_id: string | null;
  starts_at: string;
  ends_at: string;
  capacity: number;
  created_at: string;
}

export async function listSlotsForJob(jobId: string | null): Promise<InterviewSlot[]> {
  const result = await pool.query<InterviewSlot>(
    `SELECT id, company_id, job_id, interviewer_id, starts_at, ends_at, capacity, created_at
     FROM interview_slots WHERE job_id = $1 ORDER BY starts_at`,
    [jobId],
  );
  return result.rows;
}
