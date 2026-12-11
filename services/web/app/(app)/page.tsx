"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { ApplicationPanel } from "@/components/ApplicationPanel";
import { Board, type ExternalMove } from "@/components/Board";
import { Icon, type IconName } from "@/components/Icon";
import { useMe } from "@/components/Session";
import { Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { useQuery } from "@/lib/hooks";
import { useUrlState } from "@/lib/useUrlState";
import type { Job, JobDetail, Stage, Stats } from "@/lib/types";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}

function Home() {
  const me = useMe();
  const workspace = useWorkspace();
  const [selectedApp, setSelectedApp] = useUrlState("app");
  const [jobId, setJobId] = useUrlState("job");
  const stats = useQuery<Stats>("/api/stats");
  const jobs = useQuery<Job[]>("/api/jobs?limit=200&order=desc");
  const job = useQuery<JobDetail>(jobId ? `/api/jobs/${jobId}` : null);
  const [filter, setFilter] = useState("");
  const [move, setMove] = useState<ExternalMove | null>(null);

  // Anything created elsewhere (a new job or candidate) changes the numbers, so reload them.
  const { reload: reloadStats } = stats;
  const { reload: reloadJobs } = jobs;
  useEffect(() => {
    if (workspace.version > 0) {
      reloadStats();
      reloadJobs();
    }
  }, [workspace.version, reloadStats, reloadJobs]);

  const counts = useMemo<Record<Stage, number> | null>(() => {
    if (jobId) {
      return job.data ? job.data.stage_counts : null;
    }
    return stats.data ? stats.data.stages : null;
  }, [job.data, jobId, stats.data]);

  const { setData: setStats } = stats;
  const onCountsChange = useCallback(
    (next: Record<Stage, number>) => {
      if (!jobId) {
        setStats((current) =>
          current
            ? { ...current, stages: next, applications: Object.values(next).reduce((a, b) => a + b, 0) }
            : current,
        );
      }
    },
    [jobId, setStats],
  );

  const onStageChanged = useCallback(
    (applicationId: string, from: Stage, to: Stage) => {
      setMove((current) => ({ id: applicationId, from, to, seq: (current?.seq ?? 0) + 1 }));
    },
    [],
  );

  const closePanel = useCallback(() => setSelectedApp(null), [setSelectedApp]);

  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const jobTitle = jobId ? job.data?.title : null;

  return (
    <div className="page wide">
      <header className="page-head">
        <div>
          <p className="eyebrow">{me.company_name}</p>
          <h1 className="page-title">{jobTitle ? jobTitle : "Pipeline"}</h1>
          <p className="page-sub">
            {jobTitle
              ? "Every application for this job, by stage."
              : "Every application across all your jobs. Drag a card, or open it for notes and interviews."}
          </p>
        </div>
        {jobId ? (
          <Button variant="secondary" icon="arrowLeft" onClick={() => setJobId(null)}>
            All jobs
          </Button>
        ) : null}
      </header>

      {stats.error ? (
        <div className="card">
          <ErrorState message={stats.error.message} onRetry={stats.reload} />
        </div>
      ) : !stats.data ? (
        <div role="status" aria-label="Loading">
          <Skeleton height={56} style={{ borderRadius: 999, marginBottom: 20 }} />
          <Skeleton height={380} style={{ borderRadius: 20 }} />
        </div>
      ) : (
        <>
          <Chips stats={stats.data} />
          {!jobId ? <Onboarding stats={stats.data} /> : null}

          <div className="board-tools">
            <label className="sr-only" htmlFor="job-filter">
              Show applications for
            </label>
            <select
              id="job-filter"
              className="select"
              value={jobId ?? ""}
              onChange={(event) => setJobId(event.target.value || null)}
            >
              <option value="">All jobs</option>
              {(jobs.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                  {item.status === "closed" ? " (closed)" : ""}
                </option>
              ))}
            </select>
            <div className="search">
              <Icon name="search" size={17} />
              <input
                className="input"
                type="search"
                placeholder="Filter cards by name or job"
                aria-label="Filter the cards on the board"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </div>
            <span className="small subtle tnum" style={{ marginLeft: "auto" }}>
              {total} {total === 1 ? "application" : "applications"}
            </span>
          </div>

          {jobId && job.error ? (
            <div className="card">
              <EmptyState icon="briefcase" title="Job not found" action={<Button onClick={() => setJobId(null)}>Show all jobs</Button>}>
                It may have been removed, or it belongs to another company.
              </EmptyState>
            </div>
          ) : !counts ? (
            <Skeleton height={380} style={{ borderRadius: 20 }} />
          ) : total === 0 ? (
            <div className="card">
              <EmptyState
                icon="inbox"
                title="No applications yet"
                action={
                  <div className="row wrap" style={{ justifyContent: "center" }}>
                    <Button icon="plus" onClick={workspace.newJob}>
                      Post a job
                    </Button>
                    <a className="btn secondary" href="/careers" target="_blank" rel="noreferrer">
                      <Icon name="arrowUpRight" size={16} />
                      Open the careers page
                    </a>
                  </div>
                }
              >
                When someone applies to one of your open jobs, they show up here in the Applied column.
              </EmptyState>
            </div>
          ) : (
            <Board
              key={jobId ?? "all"}
              jobId={jobId}
              counts={counts}
              selectedId={selectedApp}
              filter={filter}
              externalMove={move}
              onOpen={setSelectedApp}
              onCountsChange={onCountsChange}
            />
          )}
        </>
      )}

      {selectedApp ? (
        <>
          <div className="scrim" onClick={closePanel} aria-hidden="true" />
          <aside className="drawer" aria-label="Application details">
            <ApplicationPanel id={selectedApp} onClose={closePanel} onStageChanged={onStageChanged} />
          </aside>
        </>
      ) : null}
    </div>
  );
}

function Chips({ stats }: { stats: Stats }) {
  const chips: { label: string; value: number; tone: string; icon: IconName; href?: string }[] = [
    { label: "Open jobs", value: stats.open_jobs, tone: "sky", icon: "briefcase", href: "/jobs" },
    { label: "Candidates", value: stats.candidates, tone: "mint", icon: "users", href: "/candidates" },
    { label: "Applications", value: stats.applications, tone: "yellow", icon: "inbox" },
    { label: "Interviews booked", value: stats.interviews, tone: "lilac", icon: "calendar" },
  ];
  return (
    <div className="chips">
      {chips.map((chip) => {
        const inner = (
          <>
            <span className="ico">
              <Icon name={chip.icon} size={17} />
            </span>
            <span>
              <span className="num tnum" style={{ display: "block" }}>
                {chip.value}
              </span>
              <span className="lbl" style={{ display: "block" }}>
                {chip.label}
              </span>
            </span>
          </>
        );
        return chip.href ? (
          <Link key={chip.label} href={chip.href} className={`stat-chip block block-${chip.tone}`}>
            {inner}
          </Link>
        ) : (
          <div key={chip.label} className={`stat-chip block block-${chip.tone}`}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Guided first run ---------- */

const DISMISS_KEY = "tt-onboarding-dismissed";

function Onboarding({ stats }: { stats: Stats }) {
  const workspace = useWorkspace();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  const steps = [
    {
      title: "Post a job",
      text: "Describe the role and open it for applications.",
      done: stats.open_jobs + stats.closed_jobs > 0,
      action: <Button size="sm" variant="secondary" onClick={workspace.newJob}>Post a job</Button>,
    },
    {
      title: "Add a candidate",
      text: "Candidates also appear here when they apply on your careers page.",
      done: stats.candidates > 0,
      action: <Button size="sm" variant="secondary" onClick={workspace.addCandidate}>Add one</Button>,
    },
    {
      title: "Add an interview slot",
      text: "Open a job and add the times you can interview.",
      done: stats.slots > 0,
      action: (
        <Link className="btn secondary sm" href="/jobs">
          Go to jobs
        </Link>
      ),
    },
    {
      title: "Book an interview",
      text: "Open a card, then use the Interviews tab.",
      done: stats.interviews > 0,
      action: null,
    },
  ];
  const done = steps.filter((step) => step.done).length;
  // The checklist is for a new workspace. A company that already has plenty of applications does not need it.
  if (dismissed || done === steps.length || stats.applications >= 10) {
    return null;
  }

  return (
    <section className="onboard" aria-labelledby="onboard-title">
      <button
        className="btn ghost icon dismiss"
        aria-label="Hide the getting started checklist"
        title="Hide"
        onClick={() => {
          setDismissed(true);
          try {
            localStorage.setItem(DISMISS_KEY, "1");
          } catch {
            // Without storage the checklist simply comes back on the next visit.
          }
        }}
      >
        <Icon name="x" size={18} />
      </button>
      <h2 id="onboard-title">Get set up in four steps</h2>
      <p style={{ marginTop: 4 }}>
        {done} of {steps.length} done. Your pipeline fills up as you go.
      </p>
      <div className="onboard-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Setup progress">
        <span style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <div className="steps">
        {steps.map((step) => (
          <div key={step.title} className={`step ${step.done ? "done" : ""}`}>
            <p className="t">
              <span className="box" aria-hidden="true">
                {step.done ? <Icon name="check" size={13} strokeWidth={3} /> : null}
              </span>
              <span>{step.title}</span>
              {step.done ? <span className="sr-only">(done)</span> : null}
            </p>
            <p className="small">{step.text}</p>
            {!step.done ? step.action : null}
          </div>
        ))}
      </div>
    </section>
  );
}
