"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Candidate, Job } from "@/lib/types";
import { useToast } from "./Toast";
import { Alert, Button, Modal } from "./ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewJobModal({ onClose, onCreated }: { onClose: () => void; onCreated: (job: Job) => void }) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [headcount, setHeadcount] = useState("1");
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = Number(headcount);
  const countOk = Number.isInteger(count) && count >= 1 && count <= 999;
  const titleError = touched && title.trim().length === 0 ? "Give the job a title." : null;
  const countError = touched && !countOk ? "Openings must be a whole number from 1 to 999." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (title.trim().length === 0 || !countOk) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const job = await api<Job>("/api/jobs", {
        method: "POST",
        json: { title: title.trim(), description: description.trim(), headcount: count, status },
      });
      toast.success(`“${job.title}” is posted.`);
      onCreated(job);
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

export function AddCandidateModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (candidate: Candidate) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [resume, setResume] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = touched && name.trim().length === 0 ? "Enter the candidate's name." : null;
  const emailError = touched && !EMAIL.test(email.trim()) ? "Enter a valid email address." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length === 0 || !EMAIL.test(email.trim())) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const candidate = await api<Candidate>("/api/candidates", {
        method: "POST",
        json: { name: name.trim(), email: email.trim(), resume_text: resume },
      });
      toast.success(`${candidate.name} was added.`);
      onCreated(candidate);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Add a candidate"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="add-candidate" loading={submitting} disabled={submitting}>
            Add candidate
          </Button>
        </>
      }
    >
      <form id="add-candidate" className="stack" onSubmit={submit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        <div className="field">
          <label htmlFor="cand-name">Full name</label>
          <input
            id="cand-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "cand-name-error" : undefined}
          />
          {nameError ? (
            <p id="cand-name-error" className="field-error">
              {nameError}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="cand-email">Email</label>
          <input
            id="cand-email"
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "cand-email-error" : undefined}
          />
          {emailError ? (
            <p id="cand-email-error" className="field-error">
              {emailError}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="cand-resume">Resume text</label>
          <textarea
            id="cand-resume"
            className="textarea"
            value={resume}
            onChange={(event) => setResume(event.target.value)}
            placeholder="Paste their resume or a short summary. It is searchable."
          />
          <p className="hint">Optional.</p>
        </div>
      </form>
    </Modal>
  );
}
