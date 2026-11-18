"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { Alert, Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { PublicJob } from "@/lib/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ApplyPage() {
  const { id } = useParams<{ id: string }>();
  const { data: job, error, loading, reload } = useQuery<PublicJob>(`/public/jobs/${id}`);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [resume, setResume] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const nameError = touched && name.trim().length === 0 ? "Tell us your name." : null;
  const emailError = touched && !EMAIL.test(email.trim()) ? "Enter a valid email address." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length === 0 || !EMAIL.test(email.trim())) {
      return;
    }
    setSubmitting(true);
    setProblem(null);
    try {
      await api("/public/apply", {
        method: "POST",
        json: { job_id: id, name: name.trim(), email: email.trim(), resume_text: resume },
      });
      setSent(true);
    } catch (caught) {
      setProblem(errorMessage(caught));
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <div className="public-body">
        <Link href="/careers" className="crumb">
          <Icon name="arrowLeft" size={16} /> All open roles
        </Link>
        <div className="card">
          {error.status === 404 ? (
            <EmptyState
              icon="briefcase"
              title="This role is no longer open"
              action={
                <Link href="/careers" className="btn">
                  See open roles
                </Link>
              }
            >
              It may have been filled, or the link may be out of date.
            </EmptyState>
          ) : (
            <ErrorState message={error.message} onRetry={reload} />
          )}
        </div>
      </div>
    );
  }

  if (loading || !job) {
    return (
      <div className="public-body" role="status" aria-label="Loading role">
        <Skeleton width={120} height={14} />
        <Skeleton width="50%" height={36} style={{ marginTop: 20 }} />
        <Skeleton height={240} style={{ marginTop: 28 }} />
      </div>
    );
  }

  if (sent) {
    return (
      <div className="public-body">
        <div className="card">
          <EmptyState
            icon="checkCircle"
            title="Application sent"
            action={
              <Link href="/careers" className="btn secondary">
                See other roles
              </Link>
            }
          >
            Thanks, {name.trim().split(" ")[0]}. {job.company_name} has your application for {job.title}. If it is a
            good fit, someone will get in touch at {email.trim()}.
          </EmptyState>
        </div>
      </div>
    );
  }

  return (
    <div className="public-body">
      <Link href="/careers" className="crumb">
        <Icon name="arrowLeft" size={16} /> All open roles
      </Link>

      <div className="detail-grid">
        <article className="card pad">
          <p className="small" style={{ fontWeight: 700, color: "var(--brand)" }}>
            {job.company_name}
          </p>
          <h1 className="page-title" style={{ fontSize: 32, margin: "6px 0 10px" }}>
            {job.title}
          </h1>
          <p className="small subtle">
            Posted {formatDate(job.created_at)} · {job.headcount} {job.headcount === 1 ? "opening" : "openings"}
          </p>
          <hr className="divider" style={{ margin: "20px 0" }} />
          <p className="resume">{job.description || "The team will share more about the role when you apply."}</p>
        </article>

        <form className="card pad stack" onSubmit={submit} noValidate aria-labelledby="apply-title">
          <h2 className="card-title" id="apply-title">
            Apply for this role
          </h2>
          {problem ? <Alert>{problem}</Alert> : null}
          <div className="field">
            <label htmlFor="apply-name">Full name</label>
            <input
              id="apply-name"
              className="input"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "apply-name-error" : undefined}
            />
            {nameError ? (
              <p id="apply-name-error" className="field-error">
                {nameError}
              </p>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor="apply-email">Email</label>
            <input
              id="apply-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? "apply-email-error" : undefined}
            />
            {emailError ? (
              <p id="apply-email-error" className="field-error">
                {emailError}
              </p>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor="apply-resume">Resume or a short intro</label>
            <textarea
              id="apply-resume"
              className="textarea"
              style={{ minHeight: 140 }}
              value={resume}
              onChange={(event) => setResume(event.target.value)}
              placeholder="Paste your resume, or tell us what you have worked on."
            />
            <p className="hint">Optional, but it helps us a lot.</p>
          </div>
          <Button type="submit" loading={submitting} disabled={submitting} style={{ height: 44 }}>
            Send application
          </Button>
        </form>
      </div>
    </div>
  );
}
