"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { useMe } from "@/components/Session";
import { useToast } from "@/components/Toast";
import {
  Alert,
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  JobStatus,
  Modal,
  Skeleton,
  StageBadge,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dayOfMonth, formatDate, formatDay, formatMonth, formatRange, timeAgo } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { STAGE_LABEL } from "@/lib/stages";
import { STAGES, type ApplicationDetail, type Interview, type Note, type Slot, type Stage } from "@/lib/types";

const NOTE_PAGE = 20;

export default function ApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: application, error, loading, reload, setData } = useQuery<ApplicationDetail>(`/api/applications/${id}`);
  const [moving, setMoving] = useState(false);

  async function changeStage(next: Stage) {
    if (!application || next === application.stage) {
      return;
    }
    const previous = application.stage;
    setMoving(true);
    setData((current) => (current ? { ...current, stage: next } : current));
    try {
      await api(`/api/applications/${application.id}`, { method: "PATCH", json: { stage: next } });
      toast.success(`${application.candidate_name} moved to ${STAGE_LABEL[next]}.`);
    } catch (caught) {
      setData((current) => (current ? { ...current, stage: previous } : current));
      toast.error(`Could not change the stage. ${errorMessage(caught)}`);
    } finally {
      setMoving(false);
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
            <EmptyState
              icon="inbox"
              title="Application not found"
              action={
                <Link href="/jobs" className="btn">
                  Back to jobs
                </Link>
              }
            >
              It may have been removed, or it belongs to another company.
            </EmptyState>
          ) : (
            <ErrorState message={error.message} onRetry={reload} />
          )}
        </div>
      </div>
    );
  }

  if (loading || !application) {
    return (
      <div className="page" role="status" aria-label="Loading application">
        <Skeleton width={140} height={14} />
        <div className="row" style={{ marginTop: 24 }}>
          <Skeleton width={56} height={56} style={{ borderRadius: "50%" }} />
          <div className="grow stack tight">
            <Skeleton width="32%" height={28} />
            <Skeleton width="22%" />
          </div>
        </div>
        <Skeleton height={260} style={{ marginTop: 32 }} />
      </div>
    );
  }

  return (
    <div className="page">
      <Link href={`/jobs/${application.job_id}`} className="crumb">
        <Icon name="arrowLeft" size={16} /> Back to {application.job_title} pipeline
      </Link>

      <header className="page-head">
        <div className="row" style={{ gap: 18 }}>
          <Avatar name={application.candidate_name} size="lg" />
          <div>
            <h1 className="page-title" style={{ fontSize: 30 }}>
              {application.candidate_name}
            </h1>
            <p className="muted row wrap" style={{ gap: 12, marginTop: 6 }}>
              <span>Applied for</span>
              <Link href={`/jobs/${application.job_id}`} style={{ fontWeight: 600 }}>
                {application.job_title}
              </Link>
              <StageBadge stage={application.stage} />
            </p>
          </div>
        </div>
        <div className="field" style={{ minWidth: 200 }}>
          <label htmlFor="stage">Move to stage</label>
          <div className="row" style={{ gap: 8 }}>
            <select
              id="stage"
              className="select"
              value={application.stage}
              disabled={moving}
              onChange={(event) => void changeStage(event.target.value as Stage)}
            >
              {STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABEL[stage]}
                </option>
              ))}
            </select>
            {moving ? <span className="spinner" role="status" aria-label="Saving" /> : null}
          </div>
        </div>
      </header>

      <div className="detail-grid">
        <Notes applicationId={application.id} />
        <div className="stack">
          <section className="card pad" aria-labelledby="details-title">
            <h2 className="card-title" id="details-title" style={{ marginBottom: 16 }}>
              Details
            </h2>
            <dl className="meta-grid" style={{ margin: 0 }}>
              <div>
                <dt>Candidate</dt>
                <dd>
                  <Link href={`/candidates/${application.candidate_id}`}>{application.candidate_name}</Link>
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
                <dd className="row" style={{ gap: 8 }}>
                  {application.job_title} <JobStatus status={application.job_status} />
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
          </section>
          <Interviews applicationId={application.id} jobId={application.job_id} />
        </div>
      </div>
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

  // Pages are appended as "Show more" is pressed; the first page replaces the list.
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
    <section className="card pad" aria-labelledby="notes-title">
      <h2 className="card-title" id="notes-title" style={{ marginBottom: 16 }}>
        Notes
      </h2>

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

      <hr className="divider" style={{ margin: "22px 0" }} />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && notes.length === 0 ? (
        <div className="stack" role="status" aria-label="Loading notes">
          <Skeleton height={64} />
          <Skeleton height={64} />
        </div>
      ) : notes.length === 0 ? (
        <EmptyState icon="note" title="No notes yet">
          Capture what you learn here so the whole team can see it.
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
    </section>
  );
}

/* ---------- Interviews ---------- */

function Interviews({ applicationId, jobId }: { applicationId: string; jobId: string }) {
  const { data, error, loading, reload } = useQuery<Interview[]>(`/api/applications/${applicationId}/interviews`);
  const [booking, setBooking] = useState(false);

  return (
    <section className="card" aria-labelledby="interviews-title">
      <div className="row between" style={{ padding: "20px 20px 8px" }}>
        <h2 className="card-title" id="interviews-title">
          Interviews
        </h2>
        <Button variant="secondary" size="sm" icon="calendar" onClick={() => setBooking(true)}>
          Book
        </Button>
      </div>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div style={{ padding: 20 }} role="status" aria-label="Loading interviews">
          <Skeleton height={52} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon="calendar" title="No interviews booked">
          Pick one of the job’s open slots to book the first interview.
        </EmptyState>
      ) : (
        <ul className="list">
          {data.map((interview) => (
            <li key={interview.id} className="list-row">
              <span className="slot-date" aria-hidden="true">
                <span className="d tnum">{dayOfMonth(interview.starts_at)}</span>
                <br />
                <span className="m">{formatMonth(interview.starts_at)}</span>
              </span>
              <span className="grow">
                <span className="title" style={{ display: "block" }}>
                  {formatDay(interview.starts_at)}
                </span>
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
    </section>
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
            <Skeleton height={58} />
            <Skeleton height={58} />
          </>
        ) : available.length === 0 ? (
          <EmptyState icon="calendar" title="No open slots">
            This job has no upcoming slots with room left. Add some on the job’s Interview slots tab.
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
                    borderColor: chosen === slot.id ? "var(--brand)" : undefined,
                    boxShadow: chosen === slot.id ? "0 0 0 3px color-mix(in srgb, var(--brand) 20%, transparent)" : undefined,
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
                    <span className="title" style={{ display: "block", fontWeight: 700 }}>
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
