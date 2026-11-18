"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { Avatar, Button, EmptyState, ErrorState, Skeleton, StageBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, timeAgo } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { ApplicationSummary, Candidate } from "@/lib/types";

export default function CandidatePage() {
  const { id } = useParams<{ id: string }>();
  const { data: candidate, error, loading, reload } = useQuery<Candidate>(`/api/candidates/${id}`);

  if (error) {
    return (
      <div className="page">
        <Link href="/candidates" className="crumb">
          <Icon name="arrowLeft" size={16} /> All candidates
        </Link>
        <div className="card">
          {error.status === 404 ? (
            <EmptyState
              icon="users"
              title="Candidate not found"
              action={
                <Link href="/candidates" className="btn">
                  Back to candidates
                </Link>
              }
            >
              They may have been removed, or they belong to another company.
            </EmptyState>
          ) : (
            <ErrorState message={error.message} onRetry={reload} />
          )}
        </div>
      </div>
    );
  }

  if (loading || !candidate) {
    return (
      <div className="page" role="status" aria-label="Loading candidate">
        <Skeleton width={110} height={14} />
        <div className="row" style={{ marginTop: 24 }}>
          <Skeleton width={56} height={56} style={{ borderRadius: "50%" }} />
          <div className="grow stack tight">
            <Skeleton width="30%" height={28} />
            <Skeleton width="20%" />
          </div>
        </div>
        <Skeleton height={220} style={{ marginTop: 32 }} />
      </div>
    );
  }

  return (
    <div className="page">
      <Link href="/candidates" className="crumb">
        <Icon name="arrowLeft" size={16} /> All candidates
      </Link>

      <header className="row" style={{ gap: 18, marginBottom: 28 }}>
        <Avatar name={candidate.name} size="lg" />
        <div>
          <h1 className="page-title" style={{ fontSize: 30 }}>
            {candidate.name}
          </h1>
          <p className="muted row" style={{ gap: 14, marginTop: 4, flexWrap: "wrap" }}>
            <a href={`mailto:${candidate.email}`} className="row" style={{ gap: 6 }}>
              <Icon name="mail" size={16} />
              {candidate.email}
            </a>
            <span className="small subtle">Added {formatDate(candidate.created_at)}</span>
          </p>
        </div>
      </header>

      <div className="detail-grid">
        <div className="stack">
          <section className="card pad" aria-labelledby="resume-title">
            <h2 className="card-title" id="resume-title" style={{ marginBottom: 14 }}>
              Resume
            </h2>
            {candidate.resume_text && candidate.resume_text.trim().length > 0 ? (
              <p className="resume">{candidate.resume_text}</p>
            ) : (
              <p className="muted">No resume text on file for this candidate.</p>
            )}
          </section>
        </div>

        <div className="stack">
          <Applications candidateId={candidate.id} />
          <Tags candidateId={candidate.id} />
        </div>
      </div>
    </div>
  );
}

function Applications({ candidateId }: { candidateId: string }) {
  const { data, error, loading, reload } = useQuery<ApplicationSummary[]>(
    `/api/applications?candidate_id=${candidateId}&limit=100`,
  );

  return (
    <section className="card" aria-labelledby="apps-title">
      <div style={{ padding: "20px 20px 8px" }}>
        <h2 className="card-title" id="apps-title">
          Applications
        </h2>
      </div>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div className="stack tight" style={{ padding: 20 }} role="status" aria-label="Loading applications">
          <Skeleton height={44} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon="briefcase" title="No applications">
          This candidate has not been put forward for a job yet.
        </EmptyState>
      ) : (
        <ul className="list">
          {data.map((application) => (
            <li key={application.id}>
              <Link className="list-row" href={`/applications/${application.id}`}>
                <span className="grow">
                  <span className="title truncate" style={{ display: "block" }}>
                    {application.job_title}
                  </span>
                  <span className="small subtle">Applied {timeAgo(application.created_at)}</span>
                </span>
                <StageBadge stage={application.stage} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Tags({ candidateId }: { candidateId: string }) {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useQuery<{ tags: string[] }>(`/api/candidates/${candidateId}/tags`);
  const [value, setValue] = useState("");
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    const tag = value.trim();
    if (tag.length === 0) {
      setProblem("Type a tag first.");
      return;
    }
    if (tag.length > 30) {
      setProblem("Tags can be up to 30 characters.");
      return;
    }
    setAdding(true);
    setProblem(null);
    try {
      const created = await api<{ tag: string }>(`/api/candidates/${candidateId}/tags`, { method: "POST", json: { tag } });
      setData((current) => ({
        tags: Array.from(new Set([...(current?.tags ?? []), created.tag])).sort((a, b) => a.localeCompare(b)),
      }));
      setValue("");
    } catch (caught) {
      setProblem(errorMessage(caught));
    } finally {
      setAdding(false);
    }
  }

  async function remove(tag: string) {
    const previous = data;
    setData((current) => ({ tags: (current?.tags ?? []).filter((item) => item !== tag) }));
    try {
      await api(`/api/candidates/${candidateId}/tags/${encodeURIComponent(tag)}`, { method: "DELETE" });
    } catch (caught) {
      setData(() => previous);
      toast.error(`Could not remove “${tag}”. ${errorMessage(caught)}`);
    }
  }

  return (
    <section className="card pad" aria-labelledby="tags-title">
      <h2 className="card-title" id="tags-title" style={{ marginBottom: 14 }}>
        Tags
      </h2>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <Skeleton height={28} width="70%" />
      ) : (
        <div className="stack tight">
          {data && data.tags.length > 0 ? (
            <ul className="row wrap" style={{ listStyle: "none", padding: 0, margin: 0, gap: 8 }}>
              {data.tags.map((tag) => (
                <li key={tag} className="pill tag" style={{ paddingRight: 4 }}>
                  <Icon name="tag" size={13} />
                  {tag}
                  <button
                    className="btn ghost icon"
                    style={{ width: 20, height: 20, color: "inherit" }}
                    onClick={() => void remove(tag)}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <Icon name="x" size={13} strokeWidth={2.2} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">No tags yet. Tags like “backend” or “referral” make candidates easy to group.</p>
          )}
          <form className="row" onSubmit={add} style={{ marginTop: 6 }} noValidate>
            <div className="grow">
              <label className="sr-only" htmlFor="new-tag">
                New tag
              </label>
              <input
                id="new-tag"
                className="input"
                placeholder="Add a tag"
                value={value}
                maxLength={40}
                onChange={(event) => setValue(event.target.value)}
                aria-invalid={problem ? true : undefined}
              />
            </div>
            <Button type="submit" variant="secondary" loading={adding} disabled={adding}>
              Add
            </Button>
          </form>
          {problem ? <p className="field-error">{problem}</p> : null}
        </div>
      )}
    </section>
  );
}
