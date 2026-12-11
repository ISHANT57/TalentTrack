"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { JobPanel, jobTone } from "@/components/JobPanel";
import { Button, EmptyState, ErrorState, JobStatus, PageHeader, Pager, Skeleton } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { formatDate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/hooks";
import { useUrlState } from "@/lib/useUrlState";
import type { Job } from "@/lib/types";

const PAGE_SIZE = 20;
type Filter = "all" | "open" | "closed";

export default function JobsPage() {
  return (
    <Suspense fallback={null}>
      <Jobs />
    </Suspense>
  );
}

function Jobs() {
  const workspace = useWorkspace();
  const [selected, setSelected] = useUrlState("j");
  const [filter, setFilter] = useState<Filter>("open");
  const [term, setTerm] = useState("");
  const [offset, setOffset] = useState(0);
  const query = useDebounced(term.trim(), 300);

  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset), order: "desc" });
    if (filter !== "all") {
      params.set("status", filter);
    }
    if (query.length > 0) {
      params.set("q", query);
    }
    return `/api/jobs?${params.toString()}`;
  }, [filter, offset, query]);
  const { data, error, loading, reload } = useQuery<Job[]>(path);
  const jobs = data ?? [];

  useEffect(() => {
    if (workspace.version > 0) {
      setOffset(0);
      reload();
    }
  }, [workspace.version, reload]);

  const closePanel = useCallback(() => setSelected(null), [setSelected]);

  return (
    <div className="page wide">
      <PageHeader eyebrow="Hiring" title="Jobs" sub="Pick a job to see its pipeline, description and interview slots." />

      <div className="split">
        <div className="split-list">
          <div className="toolbar">
            <div className="seg" role="group" aria-label="Filter by status">
              {(["open", "closed", "all"] as const).map((value) => (
                <button
                  key={value}
                  aria-pressed={filter === value}
                  onClick={() => {
                    setFilter(value);
                    setOffset(0);
                  }}
                >
                  {value === "all" ? "All" : value === "open" ? "Open" : "Closed"}
                </button>
              ))}
            </div>
            <div className="search">
              <Icon name="search" size={17} />
              <input
                className="input"
                type="search"
                placeholder="Search jobs"
                aria-label="Search jobs by title"
                value={term}
                onChange={(event) => {
                  setTerm(event.target.value);
                  setOffset(0);
                }}
              />
            </div>
          </div>

          {error ? (
            <div className="card">
              <ErrorState message={error.message} onRetry={reload} />
            </div>
          ) : loading && !data ? (
            <div className="stack tight" role="status" aria-label="Loading jobs">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} height={70} style={{ borderRadius: 14 }} />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="card">
              <EmptyState
                icon="briefcase"
                title={term ? "No jobs match that title" : filter === "closed" ? "No closed jobs" : "No jobs here yet"}
                action={
                  !term && filter !== "closed" ? (
                    <Button icon="plus" onClick={workspace.newJob}>
                      Post your first job
                    </Button>
                  ) : undefined
                }
              >
                {term ? "Try a different word, or clear the search." : "Jobs you post will show up here."}
              </EmptyState>
            </div>
          ) : (
            <>
              <ul className="stack tight" style={{ listStyle: "none", padding: 0, margin: 0, opacity: loading ? 0.6 : 1 }}>
                {jobs.map((job) => (
                  <li key={job.id}>
                    <button className="item" aria-current={selected === job.id ? "true" : undefined} onClick={() => setSelected(job.id)}>
                      <span className={`job-icon block block-${jobTone(job.id)}`}>{job.title.charAt(0).toUpperCase()}</span>
                      <span className="grow">
                        <span className="title truncate" style={{ display: "block" }}>
                          {job.title}
                        </span>
                        <span className="small muted">
                          {job.headcount} {job.headcount === 1 ? "opening" : "openings"} · {formatDate(job.created_at)}
                        </span>
                      </span>
                      <JobStatus status={job.status} />
                    </button>
                  </li>
                ))}
              </ul>
              <Pager offset={offset} limit={PAGE_SIZE} count={jobs.length} onChange={setOffset} noun="Jobs" />
            </>
          )}
        </div>

        <aside
          className={`split-panel ${selected ? "" : "split-empty-wrap"}`}
          aria-label="Job details"
        >
          {selected ? (
            <JobPanel id={selected} onClose={closePanel} onChanged={reload} />
          ) : (
            <div className="split-empty">
              <EmptyState icon="briefcase" title="Select a job">
                Its pipeline, description and interview slots open here, without leaving the list.
              </EmptyState>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
