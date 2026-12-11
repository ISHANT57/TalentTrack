"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { dayOfMonth, formatDate, formatDay, formatMonth, formatRange, timeAgo } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { STAGE_LABEL } from "@/lib/stages";
import { STAGES, type ApplicationDetail, type Interview, type Note, type Slot, type Stage } from "@/lib/types";
import { Icon } from "./Icon";
import { useMe } from "./Session";
import { useToast } from "./Toast";
import { Alert, Avatar, Button, EmptyState, ErrorState, JobStatus, Modal, Skeleton } from "./ui";

const NOTE_PAGE = 20;
type Tab = "notes" | "interviews" | "details";

export function ApplicationPanel({
  id,
  onClose,
  onStageChanged,
}: {
  id: string;
  onClose: () => void;
  onStageChanged?: (applicationId: string, from: Stage, to: Stage) => void;
}) {
  const toast = useToast();
  const { data: application, error, loading, reload, setData } = useQuery<ApplicationDetail>(`/api/applications/${id}`);
  const [tab, setTab] = useState<Tab>("notes");
  const [moving, setMoving] = useState(false);

  useEffect(() => setTab("notes"), [id]);

  const changeStage = useCallback(
    async (next: Stage) => {
      if (!application || next === application.stage || moving) {
        return;
      }
      const previous = application.stage;
      setMoving(true);
      setData((current) => (current ? { ...current, stage: next } : current));
      try {
        await api(`/api/applications/${application.id}`, { method: "PATCH", json: { stage: next } });
        onStageChanged?.(application.id, previous, next);
        toast.success(`${application.candidate_name} moved to ${STAGE_LABEL[next]}.`);
      } catch (caught) {
        setData((current) => (current ? { ...current, stage: previous } : current));
        toast.error(`Could not change the stage. ${errorMessage(caught)}`);
      } finally {
        setMoving(false);
      }
    },
    [application, moving, onStageChanged, setData, toast],
  );

  // [ and ] move the application one stage back or forward; Escape closes the panel (unless a dialog is open).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const el = event.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
      if (event.key === "Escape") {
        if (!document.querySelector(".overlay, .palette-overlay")) {
          onClose();
        }
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || !application) {
        return;
      }
      if (event.key === "[" || event.key === "]") {
        const index = STAGES.indexOf(application.stage) + (event.key === "[" ? -1 : 1);
        if (index >= 0 && index < STAGES.length) {
          event.preventDefault();
          void changeStage(STAGES[index]);
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [application, changeStage, onClose]);

  if (error) {
    return (
      <>
        <PanelClose onClose={onClose} />
        {error.status === 404 ? (
          <EmptyState icon="inbox" title="Application not found">
            It may have been removed, or it belongs to another company.
          </EmptyState>
        ) : (
          <ErrorState message={error.message} onRetry={reload} />
        )}
      </>
    );
  }

  if (loading || !application) {
    return (
      <div role="status" aria-label="Loading application" style={{ padding: 24 }}>
        <div className="row">
          <Skeleton width={64} height={64} style={{ borderRadius: 20 }} />
          <div className="grow stack tight">
            <Skeleton width="55%" height={26} />
            <Skeleton width="35%" />
          </div>
        </div>
        <Skeleton height={44} style={{ marginTop: 22, borderRadius: 999 }} />
        <Skeleton height={200} style={{ marginTop: 22 }} />
      </div>
    );
  }

  return (
    <>
      <div className="panel-head">
        <Avatar name={application.candidate_name} size="lg" />
        <div className="grow">
          <h2 className="truncate">{application.candidate_name}</h2>
          <p className="muted small" style={{ marginTop: 6 }}>
            Applied for{" "}
            <Link href={`/jobs?j=${application.job_id}`} style={{ fontWeight: 700 }}>
              {application.job_title}
            </Link>{" "}
            · {timeAgo(application.created_at)}
          </p>
        </div>
        <button className="btn ghost icon" onClick={onClose} aria-label="Close panel" title="Close (Esc)">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div style={{ padding: "0 24px 14px" }}>
        <div className="stepper" role="group" aria-label="Stage. Press [ or ] to move one step">
          {STAGES.map((stage) => (
            <button
              key={stage}
              aria-pressed={application.stage === stage}
              disabled={moving}
              onClick={() => void changeStage(stage)}
              style={application.stage === stage ? ({ background: `var(--st-${stage})` } as CSSProperties) : undefined}
            >
              {STAGE_LABEL[stage]}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-tabs" role="tablist" aria-label="Application sections">
        {(["notes", "interviews", "details"] as const).map((value) => (
          <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)}>
            {value === "notes" ? "Notes" : value === "interviews" ? "Interviews" : "Details"}
          </button>
        ))}
      </div>

      <div className="panel-body" role="tabpanel">
        {tab === "notes" ? <Notes applicationId={application.id} /> : null}
        {tab === "interviews" ? <Interviews applicationId={application.id} jobId={application.job_id} /> : null}
        {tab === "details" ? (
          <dl className="meta-grid" style={{ paddingTop: 12 }}>
            <div>
              <dt>Candidate</dt>
              <dd>
                <Link href={`/candidates?c=${application.candidate_id}`}>{application.candidate_name}</Link>
              </dd>
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <dt>Email</dt>
              <dd style={{ overflowWrap: "anywhere" }}>
                <a href={`mailto:${application.candidate_email}`}>{application.candidate_email}</a>
              </dd>
            </div>
            <div>
              <dt>Job</dt>
              <dd className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <Link href={`/jobs?j=${application.job_id}`}>{application.job_title}</Link>
                <JobStatus status={application.job_status} />
              </dd>
            </div>
            <div>
              <dt>Applied</dt>
              <dd>{formatDate(application.created_at)}</dd>
            </div>
            <div>
              <dt>Last change</dt>
              <dd>{timeAgo(application.updated_at)}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </>
  );
}

function PanelClose({ onClose }: { onClose: () => void }) {
  return (
    <div className="row" style={{ justifyContent: "flex-end", padding: "16px 16px 0" }}>
      <button className="btn ghost icon" onClick={onClose} aria-label="Close panel">
        <Icon name="x" size={20} />
      </button>
    </div>
  );
}

/* ---------- Notes ---------- */

function Notes({ applicationId }: { applicationId: string }) {
  const me = useMe();
  const toast = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const { data, error, loading, reload } = useQuery<Note[]>(
    `/api/applications/${applicationId}/notes?limit=${NOTE_PAGE}&offset=${offset}`,
  );
  const [body, setBody] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!data) {
      return;
    }
    setNotes((current) => (offset === 0 ? data : [...current, ...data.filter((n) => !current.some((c) => c.id === n.id))]));
    setHasMore(data.length === NOTE_PAGE);
  }, [data, offset]);

  const empty = body.trim().length === 0;
  const fieldError = touched && empty ? "Write something before adding the note." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (empty) {
      return;
    }
    setSubmitting(true);
    setProblem(null);
    try {
      const created = await api<Omit<Note, "author_email">>(`/api/applications/${applicationId}/notes`, {
        method: "POST",
        json: { body: body.trim() },
      });
      setNotes((current) => [{ ...created, author_email: me.email }, ...current]);
      setBody("");
      setTouched(false);
      toast.success("Note added.");
    } catch (caught) {
      setProblem(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ paddingTop: 8 }}>
      <form className="stack tight" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="note-body" className="sr-only">
            Add a note
          </label>
          <textarea
            id="note-body"
            className="textarea"
            placeholder="Write a note about this candidate, such as how the call went."
            value={body}
            onChange={(event) => setBody(event.target.value)}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "note-error" : undefined}
            disabled={submitting}
          />
          {fieldError ? (
            <p id="note-error" className="field-error">
              {fieldError}
            </p>
          ) : null}
        </div>
        {problem ? <Alert>{problem}</Alert> : null}
        <div className="row between">
          <span className="small subtle">Visible to everyone at {me.company_name}.</span>
          <Button type="submit" icon="plus" loading={submitting} disabled={submitting}>
            Add note
          </Button>
        </div>
      </form>

      <hr className="divider" style={{ margin: "20px 0" }} />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && notes.length === 0 ? (
        <div className="stack" role="status" aria-label="Loading notes">
          <Skeleton height={64} />
          <Skeleton height={64} />
        </div>
      ) : notes.length === 0 ? (
        <EmptyState icon="note" title="No notes yet">
          Write down what you learn so the whole team can see it.
        </EmptyState>
      ) : (
        <>
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {notes.map((note) => (
              <li key={note.id} className="note">
                <Avatar name={note.author_email} size="sm" />
                <div className="grow">
                  <p className="small" style={{ marginBottom: 6 }}>
                    <strong>{note.author_email}</strong>{" "}
                    <span className="subtle" title={new Date(note.created_at).toLocaleString()}>
                      · {timeAgo(note.created_at)}
                    </span>
                  </p>
                  <div className="note-body">{note.body}</div>
                </div>
              </li>
            ))}
          </ul>
          {hasMore ? (
            <div style={{ marginTop: 18, textAlign: "center" }}>
              <Button variant="secondary" loading={loading} onClick={() => setOffset(notes.length)}>
                Show older notes
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/* ---------- Interviews ---------- */

function Interviews({ applicationId, jobId }: { applicationId: string; jobId: string }) {
  const { data, error, loading, reload } = useQuery<Interview[]>(`/api/applications/${applicationId}/interviews`);
  const [booking, setBooking] = useState(false);

  return (
    <div style={{ paddingTop: 8 }}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <p className="muted small">Booked interview times for this application.</p>
        <Button variant="secondary" size="sm" icon="calendar" onClick={() => setBooking(true)}>
          Book
        </Button>
      </div>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div role="status" aria-label="Loading interviews">
          <Skeleton height={64} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon="calendar" title="No interviews booked">
          Pick one of the job’s open slots to book the first interview.
        </EmptyState>
      ) : (
        <ul className="stack tight" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {data.map((interview) => (
            <li key={interview.id} className="slot">
              <span className="slot-date" aria-hidden="true">
                <span className="d tnum">{dayOfMonth(interview.starts_at)}</span>
                <br />
                <span className="m">{formatMonth(interview.starts_at)}</span>
              </span>
              <span className="grow">
                <span style={{ display: "block", fontWeight: 700 }}>{formatDay(interview.starts_at)}</span>
                <span className="small muted">
                  {formatRange(interview.starts_at, interview.ends_at)}
                  {interview.interviewer_email ? ` · ${interview.interviewer_email}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {booking ? (
        <BookModal
          applicationId={applicationId}
          jobId={jobId}
          booked={new Set((data ?? []).map((interview) => interview.slot_id))}
          onClose={() => setBooking(false)}
          onBooked={() => {
            setBooking(false);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function BookModal({
  applicationId,
  jobId,
  booked,
  onClose,
  onBooked,
}: {
  applicationId: string;
  jobId: string;
  booked: Set<string>;
  onClose: () => void;
  onBooked: () => void;
}) {
  const toast = useToast();
  const { data, error, loading, reload } = useQuery<Slot[]>(`/api/jobs/${jobId}/slots?limit=200`);
  const [chosen, setChosen] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const now = Date.now();
  const available = (data ?? []).filter(
    (slot) => new Date(slot.ends_at).getTime() > now && slot.booked < slot.capacity && !booked.has(slot.id),
  );

  async function book() {
    if (!chosen) {
      setProblem("Choose a slot first.");
      return;
    }
    setSubmitting(true);
    setProblem(null);
    try {
      await api(`/api/applications/${applicationId}/interviews`, { method: "POST", json: { slot_id: chosen } });
      toast.success("Interview booked. A confirmation is on its way to the candidate.");
      onBooked();
    } catch (caught) {
      setProblem(errorMessage(caught));
      setSubmitting(false);
      reload();
    }
  }

  return (
    <Modal
      title="Book an interview"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => void book()} loading={submitting} disabled={submitting || available.length === 0}>
            Book interview
          </Button>
        </>
      }
    >
      <div className="stack tight">
        {problem ? <Alert>{problem}</Alert> : null}
        {error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : loading && !data ? (
          <>
            <Skeleton height={62} />
            <Skeleton height={62} />
          </>
        ) : available.length === 0 ? (
          <EmptyState icon="calendar" title="No open slots">
            This job has no upcoming slots with room left. Add some on the job’s page.
          </EmptyState>
        ) : (
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="sr-only">Open slots</legend>
            <div className="stack tight">
              {available.map((slot) => (
                <label
                  key={slot.id}
                  className="slot"
                  style={{
                    cursor: "pointer",
                    borderColor: chosen === slot.id ? "var(--ink)" : undefined,
                    boxShadow: chosen === slot.id ? "0 0 0 3px color-mix(in srgb, var(--brand) 25%, transparent)" : undefined,
                  }}
                >
                  <input
                    type="radio"
                    name="slot"
                    value={slot.id}
                    checked={chosen === slot.id}
                    onChange={() => setChosen(slot.id)}
                    className="sr-only"
                  />
                  <span className="slot-date" aria-hidden="true">
                    <span className="d tnum">{dayOfMonth(slot.starts_at)}</span>
                    <br />
                    <span className="m">{formatMonth(slot.starts_at)}</span>
                  </span>
                  <span className="grow">
                    <span style={{ display: "block", fontWeight: 700 }}>
                      {formatDay(slot.starts_at)} · {formatRange(slot.starts_at, slot.ends_at)}
                    </span>
                    <span className="small muted">
                      {slot.interviewer_email} · {slot.capacity - slot.booked} of {slot.capacity} seats left
                    </span>
                  </span>
                  {chosen === slot.id ? (
                    <span style={{ color: "var(--brand)" }}>
                      <Icon name="checkCircle" size={22} />
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </Modal>
  );
}
