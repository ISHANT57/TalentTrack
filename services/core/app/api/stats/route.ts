import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { STAGES } from "../../../src/http";

// Everything the dashboard needs in one request, all scoped to the caller's company.
export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");

  const [jobs, candidates, stages, upcoming, recent, totals] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      "SELECT status, count(*)::int AS count FROM jobs WHERE company_id = $1 GROUP BY status",
      [companyId],
    ),
    pool.query<{ count: number }>("SELECT count(*)::int AS count FROM candidates WHERE company_id = $1", [
      companyId,
    ]),
    pool.query<{ stage: string; count: number }>(
      "SELECT stage, count(*)::int AS count FROM applications WHERE company_id = $1 GROUP BY stage",
      [companyId],
    ),
    pool.query(
      `SELECT i.id, i.application_id, c.name AS candidate_name, j.title AS job_title,
              s.starts_at, s.ends_at, u.email AS interviewer_email
       FROM interviews i
       JOIN interview_slots s ON s.id = i.slot_id AND s.company_id = i.company_id
       JOIN applications a ON a.id = i.application_id AND a.company_id = i.company_id
       JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
       JOIN users u ON u.id = s.interviewer_id AND u.company_id = s.company_id
       WHERE i.company_id = $1 AND s.starts_at >= now()
       ORDER BY s.starts_at LIMIT 5`,
      [companyId],
    ),
    pool.query(
      `SELECT a.id, c.name AS candidate_name, j.title AS job_title, a.stage, a.created_at
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
       JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
       WHERE a.company_id = $1 ORDER BY a.created_at DESC, a.id LIMIT 6`,
      [companyId],
    ),
    pool.query<{ slots: number; interviews: number }>(
      `SELECT (SELECT count(*)::int FROM interview_slots WHERE company_id = $1) AS slots,
              (SELECT count(*)::int FROM interviews WHERE company_id = $1) AS interviews`,
      [companyId],
    ),
  ]);

  const stageCounts: Record<string, number> = Object.fromEntries(STAGES.map((stage) => [stage, 0]));
  for (const row of stages.rows) {
    stageCounts[row.stage] = row.count;
  }
  const jobCounts = { open: 0, closed: 0 } as Record<string, number>;
  for (const row of jobs.rows) {
    jobCounts[row.status] = row.count;
  }

  return NextResponse.json({
    open_jobs: jobCounts.open,
    closed_jobs: jobCounts.closed,
    candidates: candidates.rows[0].count,
    applications: Object.values(stageCounts).reduce((sum, count) => sum + count, 0),
    stages: stageCounts,
    slots: totals.rows[0].slots,
    interviews: totals.rows[0].interviews,
    upcoming_interviews: upcoming.rows,
    recent_applications: recent.rows,
  });
}
