"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  JobStatus,
  Modal,
  PageHeader,
  Pager,
  Skeleton,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/hooks";
import type { Job } from "@/lib/types";

const PAGE_SIZE = 24;
type Filter = "all" | "open" | "closed";

export default function JobsPage() {
  const [filter, setFilter] = useState<Filter>("open");
  const [term, setTerm] = useState("");
  const [offset, setOffset] = useState(0);
  const [creating, setCreating] = useState(false);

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

  function changeFilter(next: Filter) {
    setFilter(next);
    setOffset(0);
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Hiring"
        title="Jobs"
        sub="Open a job to see its applications grouped by stage."
        actions={
          <Button icon="plus" onClick={() => setCreating(true)}>
            New job
          </Button>
        }
      />

      <div className="toolbar">
        <div className="seg" role="group" aria-label="Filter by status">
          {(["open", "closed", "all"] as const).map((value) => (
            <button key={value} aria-pressed={filter === value} onClick={() => changeFilter(value)}>
              {value === "all" ? "All" : value === "open" ? "Open" : "Closed"}
            </button>
          ))}
        </div>
        <div className="search">
          <Icon name="search" size={17} />
          <input
            className="input"
            type="search"
            placeholder="Search jobs by title"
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
        <div className="job-grid" role="status" aria-label="Loading jobs">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="card job-card" key={index}>
              <Skeleton width="60%" height={20} />
              <Skeleton height={12} />
              <Skeleton width="80%" height={12} />
              <Skeleton width="40%" height={12} style={{ marginTop: 8 }} />
            </div>
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="briefcase"
            title={term ? "No jobs match that title" : filter === "closed" ? "No closed jobs" : "No jobs here yet"}
            action={
              !term && filter !== "closed" ? (
                <Button icon="plus" onClick={() => setCreating(true)}>
                  Post your first job
                </Button>
              ) : undefined
            }
          >
            {term ? "Try a different word, or clear the filter." : "Jobs you post will show up here."}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="job-grid" style={{ opacity: loading ? 0.6 : 1 }}>
            {jobs.map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="card job-card">
                <div className="row between" style={{ alignItems: "flex-start" }}>
                  <h3 className="clamp-2">{job.title}</h3>
                  <JobStatus status={job.status} />
                </div>
                <p className="small muted clamp-2" style={{ minHeight: 40 }}>
                  {job.description || "No description yet."}
                </p>
                <div className="row between small subtle" style={{ marginTop: "auto" }}>
                  <span>
                    {job.headcount} {job.headcount === 1 ? "opening" : "openings"}
                  </span>
                  <span>Posted {formatDate(job.created_at)}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="card" style={{ marginTop: 16, borderTop: 0 }}>
            <Pager offset={offset} limit={PAGE_SIZE} count={data?.length ?? 0} onChange={setOffset} noun="Jobs" />
          </div>
        </>
      )}

      {creating ? (
        <NewJobModal
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            setOffset(0);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function NewJobModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [headcount, setHeadcount] = useState("1");
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = Number(headcount);
  const titleError = touched && title.trim().length === 0 ? "Give the job a title." : null;
  const countError =
    touched && (!Number.isInteger(count) || count < 1 || count > 999) ? "Headcount must be a whole number from 1 to 999." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (title.trim().length === 0 || !Number.isInteger(count) || count < 1 || count > 999) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api<Job>("/api/jobs", {
        method: "POST",
        json: { title: title.trim(), description: description.trim(), headcount: count, status },
      });
      toast.success(`“${title.trim()}” is posted.`);
      onCreated();
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Post a new job"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="new-job" loading={submitting} disabled={submitting}>
            Post job
          </Button>
        </>
      }
    >
      <form id="new-job" className="stack" onSubmit={submit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        <div className="field">
          <label htmlFor="job-title">Title</label>
          <input
            id="job-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Senior Backend Engineer"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? "job-title-error" : undefined}
          />
          {titleError ? (
            <p id="job-title-error" className="field-error">
              {titleError}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="job-description">Description</label>
          <textarea
            id="job-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What will this person do, and what do they need to bring?"
          />
        </div>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="job-headcount">Openings</label>
            <input
              id="job-headcount"
              className="input tnum"
              type="number"
              min={1}
              max={999}
              value={headcount}
              onChange={(event) => setHeadcount(event.target.value)}
              aria-invalid={countError ? true : undefined}
              aria-describedby={countError ? "job-headcount-error" : undefined}
            />
            {countError ? (
              <p id="job-headcount-error" className="field-error">
                {countError}
              </p>
            ) : null}
          </div>
          <div className="field grow">
            <label htmlFor="job-status">Status</label>
            <select
              id="job-status"
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value as "open" | "closed")}
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
