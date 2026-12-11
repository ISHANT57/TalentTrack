"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatDate, timeAgo } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { ApplicationSummary, Candidate } from "@/lib/types";
import { useEscape } from "@/lib/useEscape";
import { AiProfile, AskAi } from "./AiPanels";
import { Icon } from "./Icon";
import { useToast } from "./Toast";
import { Avatar, Button, EmptyState, ErrorState, Skeleton, StageBadge } from "./ui";

export function CandidatePanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: candidate, error, loading, reload } = useQuery<Candidate>(`/api/candidates/${id}`);
  useEscape(onClose);

  if (error) {
    return (
      <>
        <div className="row" style={{ justifyContent: "flex-end", padding: "16px 16px 0" }}>
          <button className="btn ghost icon" onClick={onClose} aria-label="Close panel">
            <Icon name="x" size={20} />
          </button>
        </div>
        {error.status === 404 ? (
          <EmptyState icon="users" title="Candidate not found">
            They may have been removed, or they belong to another company.
          </EmptyState>
        ) : (
          <ErrorState message={error.message} onRetry={reload} />
        )}
      </>
    );
  }

  if (loading || !candidate) {
    return (
      <div role="status" aria-label="Loading candidate" style={{ padding: 24 }}>
        <div className="row">
          <Skeleton width={64} height={64} style={{ borderRadius: 20 }} />
          <div className="grow stack tight">
            <Skeleton width="50%" height={26} />
            <Skeleton width="35%" />
          </div>
        </div>
        <Skeleton height={180} style={{ marginTop: 24 }} />
      </div>
    );
  }

  return (
    <>
      <div className="panel-head">
        <Avatar name={candidate.name} size="lg" />
        <div className="grow">
          <h2 className="truncate">{candidate.name}</h2>
          <p className="muted small row wrap" style={{ gap: 12, marginTop: 6 }}>
            <a href={`mailto:${candidate.email}`} className="row" style={{ gap: 6 }}>
              <Icon name="mail" size={15} />
              {candidate.email}
            </a>
            <span className="subtle">Added {formatDate(candidate.created_at)}</span>
          </p>
        </div>
        <button className="btn ghost icon" onClick={onClose} aria-label="Close panel" title="Close (Esc)">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div className="panel-body">
        <Applications candidateId={candidate.id} />
        <AiProfile candidateId={candidate.id} />
        <Tags candidateId={candidate.id} />
        <AskAi candidateId={candidate.id} compact />
        <h3 className="section-title">Resume</h3>
        {candidate.resume_text && candidate.resume_text.trim().length > 0 ? (
          <p className="resume">{candidate.resume_text}</p>
        ) : (
          <p className="muted">No resume text on file for this candidate.</p>
        )}
      </div>
    </>
  );
}

function Applications({ candidateId }: { candidateId: string }) {
  const { data, error, loading, reload } = useQuery<ApplicationSummary[]>(
    `/api/applications?candidate_id=${candidateId}&limit=100`,
  );

  return (
    <section aria-labelledby="cand-apps">
      <h3 className="section-title" id="cand-apps">
        Applications
      </h3>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div role="status" aria-label="Loading applications">
          <Skeleton height={48} />
        </div>
      ) : !data || data.length === 0 ? (
        <p className="muted">This candidate has not been put forward for a job yet.</p>
      ) : (
        <ul className="list">
          {data.map((application) => (
            <li key={application.id}>
              <Link className="list-row" href={`/?app=${application.id}`}>
                <span className="grow">
                  <span className="title truncate" style={{ display: "block" }}>
                    {application.job_title}
                  </span>
                  <span className="small subtle">Applied {timeAgo(application.created_at)}</span>
                </span>
                <StageBadge stage={application.stage} />
                <Icon name="chevronRight" size={16} />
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
    <section aria-labelledby="cand-tags">
      <h3 className="section-title" id="cand-tags">
        Tags
      </h3>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <Skeleton height={30} width="70%" />
      ) : (
        <div className="stack tight">
          {data && data.tags.length > 0 ? (
            <ul className="row wrap" style={{ listStyle: "none", padding: 0, margin: 0, gap: 8 }}>
              {data.tags.map((tag) => (
                <li key={tag} className="pill tag" style={{ paddingRight: 4 }}>
                  <Icon name="tag" size={13} />
                  {tag}
                  <button
                    className="btn ghost icon sm"
                    style={{ width: 22, height: 22, color: "inherit" }}
                    onClick={() => void remove(tag)}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <Icon name="x" size={13} strokeWidth={2.4} />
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
