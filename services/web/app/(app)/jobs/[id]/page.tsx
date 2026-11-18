"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Board } from "@/components/Board";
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
  Skeleton,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dayOfMonth, formatDay, formatMonth, formatRange, toLocalInput } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { JobDetail, Slot, Stage } from "@/lib/types";

type Tab = "pipeline" | "slots";

export default function JobPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: job, error, loading, reload, setData } = useQuery<JobDetail>(`/api/jobs/${id}`);
  const [tab, setTab] = useState<Tab>("pipeline");
  const [toggling, setToggling] = useState(false);

  // Keep the header totals in step with moves made on the board.
  const onCountsChange = useCallback(
    (counts: Record<Stage, number>) =>
      setData((current) =>
        current
          ? { ...current, stage_counts: counts, application_count: Object.values(counts).reduce((a, b) => a + b, 0) }
          : current,
      ),
    [setData],
  );

  async function toggleStatus() {
    if (!job) {
      return;
    }
    const next = job.status === "open" ? "closed" : "open";
    setToggling(true);
    try {
      await api(`/api/jobs/${job.id}`, { method: "PATCH", json: { status: next } });
      setData((current) => (current ? { ...current, status: next } : current));
      toast.success(next === "closed" ? "Job closed. It no longer shows on the careers page." : "Job reopened.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setToggling(false);
    }
  }

  if (error) {
    return (
      <div className="page">
        <Link href="/jobs" className="crumb">
          <Icon name="arrowLeft" size={16} /> All jobs
        </Link>
        <div className="card">
          {error.status === 404 ? (
            <EmptyState icon="briefcase" title="Job not found" action={<Link href="/jobs" className="btn">Back to jobs</Link>}>
              It may have been removed, or it belongs to another company.
            </EmptyState>
          ) : (
            <ErrorState message={error.message} onRetry={reload} />
          )}
        </div>
      </div>
    );
  }

  if (loading && !job) {
    return (
      <div className="page wide" role="status" aria-label="Loading job">
        <Skeleton width={90} height={14} />
        <Skeleton width="40%" height={36} style={{ marginTop: 18 }} />
        <Skeleton height={300} style={{ marginTop: 30 }} />
      </div>
    );
  }
  if (!job) {
    return null;
  }

  return (
    <div className="page wide">
      <Link href="/jobs" className="crumb">
        <Icon name="arrowLeft" size={16} /> All jobs
      </Link>

      <PageHeader
        title={job.title}
        sub={
          <span className="row wrap" style={{ gap: 14 }}>
            <JobStatus status={job.status} />
            <span className="tnum">
              {job.application_count} {job.application_count === 1 ? "application" : "applications"}
            </span>
            <span>
              {job.headcount} {job.headcount === 1 ? "opening" : "openings"}
            </span>
          </span>
        }
        actions={
          <>
            {job.status === "open" ? (
              <a className="btn secondary" href={`/careers/${job.id}`} target="_blank" rel="noreferrer">
                <Icon name="external" size={16} />
                Public page
              </a>
            ) : null}
            <Button variant="secondary" onClick={toggleStatus} loading={toggling} disabled={toggling}>
              {job.status === "open" ? "Close job" : "Reopen job"}
            </Button>
          </>
        }
      />

      {job.description ? (
        <p className="muted" style={{ maxWidth: "72ch", marginTop: -8, marginBottom: 24 }}>
          {job.description}
        </p>
      ) : null}

      <div className="tabs" role="tablist" aria-label="Job sections">
        <button role="tab" aria-selected={tab === "pipeline"} onClick={() => setTab("pipeline")}>
          Pipeline
        </button>
        <button role="tab" aria-selected={tab === "slots"} onClick={() => setTab("slots")}>
          Interview slots
        </button>
      </div>

      {tab === "pipeline" ? (
        job.application_count === 0 ? (
          <div className="card">
            <EmptyState icon="users" title="No applications yet">
              Share the careers page link and candidates who apply will show up in the Applied column.
            </EmptyState>
          </div>
        ) : (
          <Board jobId={job.id} counts={job.stage_counts} onCountsChange={onCountsChange} />
        )
      ) : (
        <Slots jobId={job.id} />
      )}
    </div>
  );
}

/* ---------- Interview slots ---------- */

function Slots({ jobId }: { jobId: string }) {
  const { data, error, loading, reload } = useQuery<Slot[]>(`/api/jobs/${jobId}/slots?limit=200`);
  const [adding, setAdding] = useState(false);

  return (
    <section aria-labelledby="slots-title">
      <div className="row between wrap" style={{ marginBottom: 16 }}>
        <div>
          <h2 className="card-title" id="slots-title">
            Interview slots
          </h2>
          <p className="small muted">Open times candidates for this job can be booked into.</p>
        </div>
        <Button icon="plus" onClick={() => setAdding(true)}>
          Add a slot
        </Button>
      </div>

      {error ? (
        <div className="card">
          <ErrorState message={error.message} onRetry={reload} />
        </div>
      ) : loading && !data ? (
        <div className="stack tight" role="status" aria-label="Loading slots">
          <Skeleton height={66} />
          <Skeleton height={66} />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="calendar"
            title="No slots yet"
            action={
              <Button icon="plus" onClick={() => setAdding(true)}>
                Add the first slot
              </Button>
            }
          >
            Add some open times, then book candidates into them from their application.
          </EmptyState>
        </div>
      ) : (
        <ul className="list stack tight" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {data.map((slot) => {
            const full = slot.booked >= slot.capacity;
            return (
              <li key={slot.id} className="slot">
                <span className="slot-date" aria-hidden="true">
                  <span className="d tnum">{dayOfMonth(slot.starts_at)}</span>
                  <br />
                  <span className="m">{formatMonth(slot.starts_at)}</span>
                </span>
                <div className="grow">
                  <p style={{ fontWeight: 700 }}>
                    {formatDay(slot.starts_at)} · {formatRange(slot.starts_at, slot.ends_at)}
                  </p>
                  <p className="small muted truncate">Interviewer: {slot.interviewer_email}</p>
                </div>
                <div style={{ width: 120 }}>
                  <p className="small tnum" style={{ fontWeight: 600, color: full ? "var(--danger)" : "var(--ink-2)" }}>
                    {slot.booked} of {slot.capacity} booked
                  </p>
                  <div className="meter" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (slot.booked / slot.capacity) * 100)}%` }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <AddSlotModal
          jobId={jobId}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            reload();
          }}
        />
      ) : null}
    </section>
  );
}

function defaultStart(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return toLocalInput(date);
}

function AddSlotModal({ jobId, onClose, onCreated }: { jobId: string; onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [start, setStart] = useState("");
  const [minutes, setMinutes] = useState("45");
  const [capacity, setCapacity] = useState("1");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Set after mount so server and browser agree on the first render.
  useEffect(() => setStart(defaultStart()), []);

  const startDate = start ? new Date(start) : null;
  const seats = Number(capacity);
  const startError = touched && (!startDate || Number.isNaN(startDate.getTime())) ? "Pick a start time." : null;
  const seatsError = touched && (!Number.isInteger(seats) || seats < 1 || seats > 100) ? "Seats must be a whole number from 1 to 100." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!startDate || Number.isNaN(startDate.getTime()) || !Number.isInteger(seats) || seats < 1 || seats > 100) {
      return;
    }
    const end = new Date(startDate.getTime() + Number(minutes) * 60_000);
    setSubmitting(true);
    setError(null);
    try {
      await api(`/api/jobs/${jobId}/slots`, {
        method: "POST",
        json: { starts_at: startDate.toISOString(), ends_at: end.toISOString(), capacity: seats },
      });
      toast.success("Slot added.");
      onCreated();
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Add an interview slot"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="add-slot" loading={submitting} disabled={submitting}>
            Add slot
          </Button>
        </>
      }
    >
      <form id="add-slot" className="stack" onSubmit={submit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        <p className="small muted">You will be the interviewer for this slot.</p>
        <div className="field">
          <label htmlFor="slot-start">Starts</label>
          <input
            id="slot-start"
            className="input"
            type="datetime-local"
            value={start}
            onChange={(event) => setStart(event.target.value)}
            aria-invalid={startError ? true : undefined}
          />
          {startError ? <p className="field-error">{startError}</p> : null}
        </div>
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="slot-length">Length</label>
            <select id="slot-length" className="select" value={minutes} onChange={(event) => setMinutes(event.target.value)}>
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">1 hour</option>
              <option value="90">90 minutes</option>
            </select>
          </div>
          <div className="field grow">
            <label htmlFor="slot-capacity">Seats</label>
            <input
              id="slot-capacity"
              className="input tnum"
              type="number"
              min={1}
              max={100}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              aria-invalid={seatsError ? true : undefined}
            />
            {seatsError ? <p className="field-error">{seatsError}</p> : <p className="hint">How many candidates can book this time.</p>}
          </div>
        </div>
      </form>
    </Modal>
  );
}
