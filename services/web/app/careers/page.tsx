"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { PublicJob } from "@/lib/types";

export default function CareersPage() {
  const { data, error, loading, reload } = useQuery<PublicJob[]>("/public/jobs?limit=200");
  const [term, setTerm] = useState("");

  const jobs = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return (data ?? []).filter(
      (job) => needle === "" || job.title.toLowerCase().includes(needle) || job.company_name.toLowerCase().includes(needle),
    );
  }, [data, term]);

  return (
    <>
      <section className="public-hero">
        <p className="eyebrow">Open roles</p>
        <h1>Find work you will be glad to start on Monday</h1>
        <p>Every role below is open now. Pick one, tell us a little about yourself, and a real person will read it.</p>
        <div className="search" style={{ maxWidth: 460, margin: "26px auto 0", textAlign: "left" }}>
          <Icon name="search" size={17} />
          <input
            className="input"
            type="search"
            placeholder="Search by role or company"
            aria-label="Search open roles"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            style={{ minHeight: 46, borderRadius: 999, paddingLeft: 42 }}
          />
        </div>
      </section>

      <div className="public-body">
        {error ? (
          <div className="card">
            <ErrorState message={error.message} onRetry={reload} />
          </div>
        ) : loading && !data ? (
          <div className="job-grid" role="status" aria-label="Loading roles">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="card job-card">
                <Skeleton width="40%" height={12} />
                <Skeleton width="70%" height={20} />
                <Skeleton height={12} />
              </div>
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="card">
            <EmptyState icon="briefcase" title={term ? "No roles match your search" : "No open roles right now"}>
              {term ? "Try a different word." : "Check back soon, new roles are posted often."}
            </EmptyState>
          </div>
        ) : (
          <>
            <p className="small muted tnum" style={{ marginBottom: 14 }} role="status">
              {jobs.length} open {jobs.length === 1 ? "role" : "roles"}
            </p>
            <div className="job-grid">
              {jobs.map((job) => (
                <Link key={job.id} href={`/careers/${job.id}`} className="card job-card">
                  <p className="small" style={{ fontWeight: 700, color: "var(--brand)" }}>
                    {job.company_name}
                  </p>
                  <h3 className="clamp-2">{job.title}</h3>
                  <p className="small muted clamp-2" style={{ minHeight: 40 }}>
                    {job.description || "Tell us why you would be great at this."}
                  </p>
                  <div className="row between small subtle" style={{ marginTop: "auto" }}>
                    <span>Posted {formatDate(job.created_at)}</span>
                    <span className="row" style={{ gap: 4, color: "var(--brand)", fontWeight: 600 }}>
                      Apply <Icon name="arrowRight" size={15} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
