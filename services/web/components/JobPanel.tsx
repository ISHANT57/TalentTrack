"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { dayOfMonth, formatDay, formatMonth, formatRange, toLocalInput } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { STAGE_LABEL } from "@/lib/stages";
import { STAGES, type JobDetail, type Slot } from "@/lib/types";
import { useEscape } from "@/lib/useEscape";
import { AskAi, BestMatches } from "./AiPanels";
import { Icon } from "./Icon";
import { useToast } from "./Toast";
import { Alert, Button, EmptyState, ErrorState, JobStatus, Modal, Skeleton } from "./ui";

const TONES = ["sky", "yellow", "lilac", "peach", "mint", "pink"];

export function jobTone(seed: string): string {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return TONES[hash % TONES.length];
}

export function JobPanel({
  id,
  onClose,
  onChanged,
}: {
  id: string;
  onClose: () => void;
  /** Called after the job was opened or closed, so the list beside the panel can refresh. */
  onChanged: () => void;
}) {
  const toast = useToast();
  const { data: job, error, loading, reload, setData } = useQuery<JobDetail>(`/api/jobs/${id}`);
  const [toggling, setToggling] = useState(false);
  useEscape(onClose);

  async function toggleStatus() {
    if (!job) {
      return;
    }
    const next = job.status === "open" ? "closed" : "open";
    setToggling(true);
    try {
      await api(`/api/jobs/${job.id}`, { method: "PATCH", json: { status: next } });
      setData((current) => (current ? { ...current, status: next } : current));
      onChanged();
      toast.success(next === "closed" ? "Job closed. It no longer shows on the careers page." : "Job reopened.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setToggling(false);
    }
  }

  if (error) {
    return (
      <>
        <div className="row" style={{ justifyContent: "flex-end", padding: "16px 16px 0" }}>
          <button className="btn ghost icon" onClick={onClose} aria-label="Close panel">
            <Icon name="x" size={20} />
          </button>
        </div>
        {error.status === 404 ? (
          <EmptyState icon="briefcase" title="Job not found">
            It may have been removed, or it belongs to another company.
          </EmptyState>
        ) : (
          <ErrorState message={error.message} onRetry={reload} />
        )}
      </>
    );
  }

  if (loading || !job) {
    return (
      <div role="status" aria-label="Loading job" style={{ padding: 24 }}>
        <div className="row">
          <Skeleton width={56} height={56} style={{ borderRadius: 18 }} />
          <div className="grow stack tight">
            <Skeleton width="60%" height={26} />
            <Skeleton width="30%" />
          </div>
        </div>
        <Skeleton height={160} style={{ marginTop: 24 }} />
      </div>
    );
  }

  const total = job.application_count;

  return (
    <>
      <div className="panel-head">
        <span className={`job-icon block block-${jobTone(job.id)}`} style={{ width: 56, height: 56, fontSize: 24 }}>
          {job.title.charAt(0).toUpperCase()}
        </span>
        <div className="grow">
          <h2>{job.title}</h2>
          <p className="row wrap small muted" style={{ gap: 12, marginTop: 8 }}>
            <JobStatus status={job.status} />
            <span>
              {job.headcount} {job.headcount === 1 ? "opening" : "openings"}
            </span>
          </p>
        </div>
        <button className="btn ghost icon" onClick={onClose} aria-label="Close panel" title="Close (Esc)">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div className="panel-body">
        <div className="row wrap" style={{ gap: 10, marginBottom: 6 }}>
          <Link href={`/?job=${job.id}`} className="btn">
            <Icon name="home" size={16} />
            Open pipeline
          </Link>
          {job.status === "open" ? (
            <a className="btn secondary" href={`/careers/${job.id}`} target="_blank" rel="noreferrer">
              <Icon name="arrowUpRight" size={16} />
              Public page
            </a>
          ) : null}
          <Button variant="ghost" onClick={toggleStatus} loading={toggling} disabled={toggling}>
            {job.status === "open" ? "Close job" : "Reopen job"}
          </Button>
        </div>

        <h3 className="section-title">About this job</h3>
        <p className="resume">{job.description || "No description yet."}</p>

        <h3 className="section-title">
          Pipeline
          <span className="small subtle tnum" style={{ fontFamily: "var(--font-body)", fontWeight: 600 }}>
            {total} {total === 1 ? "application" : "applications"}
          </span>
        </h3>
        {total === 0 ? (
          <p className="muted">No applications yet. Share the public page and candidates who apply appear here.</p>
        ) : (
          <>
            <div className="bar" role="img" aria-label={STAGES.map((s) => `${job.stage_counts[s]} ${STAGE_LABEL[s]}`).join(", ")}>
              {STAGES.map((stage) =>
                job.stage_counts[stage] > 0 ? (
                  <span key={stage} style={{ flexGrow: job.stage_counts[stage], background: `var(--st-${stage}-dot)` } as CSSProperties} />
                ) : null,
              )}
            </div>
            <div className="legend">
              {STAGES.map((stage) => (
                <div className="legend-item" key={stage}>
                  <span className="small muted row" style={{ gap: 7 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: `var(--st-${stage}-dot)` }} aria-hidden="true" />
                    {STAGE_LABEL[stage]}
                  </span>
                  <span className="n tnum">{job.stage_counts[stage]}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <BestMatches jobId={job.id} />
        <AskAi jobId={job.id} compact />
        <Slots jobId={job.id} />
      </div>
    </>
  );
}

/* ---------- Interview slots ---------- */

function Slots({ jobId }: { jobId: string }) {
  const { data, error, loading, reload } = useQuery<Slot[]>(`/api/jobs/${jobId}/slots?limit=200`);
  const [adding, setAdding] = useState(false);

  return (
    <section aria-labelledby="slots-title">
      <h3 className="section-title" id="slots-title">
        Interview slots
        <Button variant="secondary" size="sm" icon="plus" onClick={() => setAdding(true)}>
          Add slot
        </Button>
      </h3>

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div className="stack tight" role="status" aria-label="Loading slots">
          <Skeleton height={66} />
        </div>
      ) : !data || data.length === 0 ? (
        <p className="muted">No slots yet. Add some open times, then book candidates into them from their application.</p>
      ) : (
        <ul className="stack tight" style={{ listStyle: "none", padding: 0, margin: 0 }}>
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
                <div style={{ width: 110 }}>
                  <p className="small tnum" style={{ fontWeight: 700, color: full ? "var(--danger)" : "var(--ink-2)" }}>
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
  const startOk = !!startDate && !Number.isNaN(startDate.getTime());
  const seatsOk = Number.isInteger(seats) && seats >= 1 && seats <= 100;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!startOk || !startDate || !seatsOk) {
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
            aria-invalid={touched && !startOk ? true : undefined}
          />
          {touched && !startOk ? <p className="field-error">Pick a start time.</p> : null}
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
              aria-invalid={touched && !seatsOk ? true : undefined}
            />
            {touched && !seatsOk ? (
              <p className="field-error">Seats must be a whole number from 1 to 100.</p>
            ) : (
              <p className="hint">How many candidates can book this time.</p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
