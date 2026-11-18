"use client";

import Link from "next/link";
import { useMe } from "@/components/Session";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar, EmptyState, ErrorState, PageHeader, Skeleton, StageBadge } from "@/components/ui";
import { dayOfMonth, formatMonth, formatRange, timeAgo } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { STAGE_BLURB, STAGE_COLOR, STAGE_LABEL } from "@/lib/stages";
import { STAGES, type Stats } from "@/lib/types";

export default function DashboardPage() {
  const me = useMe();
  const { data, error, loading, reload } = useQuery<Stats>("/api/stats");

  return (
    <div className="page">
      <PageHeader
        eyebrow={me.company_name}
        title="Dashboard"
        sub="Hiring activity across your jobs and candidates."
        actions={
          <Link href="/jobs" className="btn">
            <Icon name="briefcase" size={17} />
            View jobs
          </Link>
        }
      />

      {error ? (
        <div className="card">
          <ErrorState message={error.message} onRetry={reload} />
        </div>
      ) : loading || !data ? (
        <DashboardSkeleton />
      ) : (
        <Dashboard stats={data} />
      )}
    </div>
  );
}

function Dashboard({ stats }: { stats: Stats }) {
  const total = stats.applications;
  const tiles: { label: string; value: number; href: string; icon: IconName; tint: string }[] = [
    { label: "Open jobs", value: stats.open_jobs, href: "/jobs", icon: "briefcase", tint: "tint-blue" },
    { label: "Candidates", value: stats.candidates, href: "/candidates", icon: "users", tint: "tint-green" },
    { label: "Applications", value: stats.applications, href: "/jobs", icon: "inbox", tint: "tint-peach" },
    { label: "In interview", value: stats.stages.interview, href: "/jobs", icon: "calendar", tint: "tint-lav" },
  ];

  return (
    <>
      <div className="stat-grid">
        {tiles.map((tile) => (
          <Link key={tile.label} href={tile.href} className={`card stat ${tile.tint}`}>
            <span className="tile-icon">
              <Icon name={tile.icon} size={20} />
            </span>
            <span>
              <span className="num tnum" style={{ display: "block" }}>
                {tile.value}
              </span>
              <span className="lbl" style={{ display: "block" }}>
                {tile.label}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <div className="two-col">
        <section className="card pad" aria-labelledby="pipeline-title">
          <div className="row between" style={{ marginBottom: 16 }}>
            <h2 className="card-title" id="pipeline-title">
              Your pipeline
            </h2>
            <span className="small subtle tnum">{total} applications</span>
          </div>
          {total === 0 ? (
            <p className="muted">No applications yet. They will show up here as candidates apply.</p>
          ) : (
            <div className="pipeline" role="img" aria-label={`Pipeline: ${STAGES.map((s) => `${stats.stages[s]} ${STAGE_LABEL[s]}`).join(", ")}`}>
              {STAGES.map((stage) =>
                stats.stages[stage] > 0 ? (
                  <span key={stage} style={{ flexGrow: stats.stages[stage], background: STAGE_COLOR[stage] }} />
                ) : null,
              )}
            </div>
          )}
          <div className="legend">
            {STAGES.map((stage) => (
              <div className="legend-item" key={stage} title={STAGE_BLURB[stage]}>
                <span className="small muted row" style={{ gap: 7 }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: STAGE_COLOR[stage] }} aria-hidden="true" />
                  {STAGE_LABEL[stage]}
                </span>
                <span className="n tnum">{stats.stages[stage]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-labelledby="upcoming-title">
          <div className="row between" style={{ padding: "20px 20px 8px" }}>
            <h2 className="card-title" id="upcoming-title">
              Upcoming interviews
            </h2>
          </div>
          {stats.upcoming_interviews.length === 0 ? (
            <EmptyState icon="calendar" title="Nothing booked">
              Book interviews from an application and they will appear here.
            </EmptyState>
          ) : (
            <ul className="list">
              {stats.upcoming_interviews.map((interview) => (
                <li key={interview.id}>
                  <Link className="list-row" href={`/applications/${interview.application_id}`}>
                    <span className="slot-date" aria-hidden="true">
                      <span className="d tnum">{dayOfMonth(interview.starts_at)}</span>
                      <br />
                      <span className="m">{formatMonth(interview.starts_at)}</span>
                    </span>
                    <span className="grow">
                      <span className="title truncate" style={{ display: "block" }}>
                        {interview.candidate_name}
                      </span>
                      <span className="small muted truncate" style={{ display: "block" }}>
                        {interview.job_title} · {formatRange(interview.starts_at, interview.ends_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card" style={{ marginTop: 20 }} aria-labelledby="recent-title">
        <div className="row between" style={{ padding: "20px 20px 8px" }}>
          <h2 className="card-title" id="recent-title">
            Recent applications
          </h2>
        </div>
        {stats.recent_applications.length === 0 ? (
          <EmptyState icon="inbox" title="No applications yet">
            When someone applies to one of your open roles you will see them here.
          </EmptyState>
        ) : (
          <ul className="list">
            {stats.recent_applications.map((application) => (
              <li key={application.id}>
                <Link className="list-row" href={`/applications/${application.id}`}>
                  <Avatar name={application.candidate_name} />
                  <span className="grow">
                    <span className="title truncate" style={{ display: "block" }}>
                      {application.candidate_name}
                    </span>
                    <span className="small muted truncate" style={{ display: "block" }}>
                      {application.job_title}
                    </span>
                  </span>
                  <span className="small subtle">{timeAgo(application.created_at)}</span>
                  <StageBadge stage={application.stage} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard">
      <div className="stat-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="card stat">
            <Skeleton width="50%" />
            <Skeleton width="35%" height={34} style={{ marginTop: 12 }} />
          </div>
        ))}
      </div>
      <div className="two-col">
        <div className="card pad">
          <Skeleton width="30%" height={18} />
          <Skeleton height={14} style={{ marginTop: 22, borderRadius: 999 }} />
          <Skeleton height={60} style={{ marginTop: 22 }} />
        </div>
        <div className="card pad">
          <Skeleton width="45%" height={18} />
          <Skeleton height={44} style={{ marginTop: 18 }} />
          <Skeleton height={44} style={{ marginTop: 10 }} />
        </div>
      </div>
    </div>
  );
}
