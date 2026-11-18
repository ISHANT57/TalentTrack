"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, EmptyState, ErrorState, LoadingRows, Modal, PageHeader, Pager } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/hooks";
import type { Candidate } from "@/lib/types";

const PAGE_SIZE = 25;

export default function CandidatesPage() {
  const [term, setTerm] = useState("");
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const query = useDebounced(term.trim(), 300);
  const searching = query.length > 0;

  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (searching) {
      params.set("q", query);
      return `/api/candidates/search?${params.toString()}`;
    }
    params.set("order", "desc");
    return `/api/candidates?${params.toString()}`;
  }, [query, searching, offset]);
  const { data, error, loading, reload } = useQuery<Candidate[]>(path);

  return (
    <div className="page">
      <PageHeader
        eyebrow="People"
        title="Candidates"
        sub="Everyone who has applied to your company, in one place."
        actions={
          <Button icon="plus" onClick={() => setAdding(true)}>
            Add candidate
          </Button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={17} />
          <input
            className="input"
            type="search"
            placeholder="Search by name, email or anything in the resume"
            aria-label="Search candidates"
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
              setOffset(0);
            }}
          />
        </div>
        {searching && data ? (
          <p className="small muted" role="status">
            {data.length === 0 ? "No matches" : `${data.length}${data.length === PAGE_SIZE ? "+" : ""} ${data.length === 1 ? "match" : "matches"}`}
          </p>
        ) : null}
      </div>

      <div className="card flush">
        {error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : loading && !data ? (
          <LoadingRows rows={6} />
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={searching ? "search" : "users"}
            title={searching ? `Nobody matches “${query}”` : "No candidates yet"}
            action={
              searching ? (
                <Button variant="secondary" onClick={() => setTerm("")}>
                  Clear search
                </Button>
              ) : (
                <Button icon="plus" onClick={() => setAdding(true)}>
                  Add the first candidate
                </Button>
              )
            }
          >
            {searching
              ? "Check the spelling, or try part of an email address or a skill from their resume."
              : "Candidates appear here when they apply, or when you add them yourself."}
          </EmptyState>
        ) : (
          <>
            <ul className="list" style={{ opacity: loading ? 0.6 : 1 }}>
              {data.map((candidate) => (
                <li key={candidate.id}>
                  <Link className="list-row" href={`/candidates/${candidate.id}`}>
                    <Avatar name={candidate.name} />
                    <span className="grow">
                      <span className="title truncate" style={{ display: "block" }}>
                        {candidate.name}
                      </span>
                      <span className="small muted truncate" style={{ display: "block" }}>
                        {candidate.email}
                      </span>
                    </span>
                    <span className="small subtle">Added {formatDate(candidate.created_at)}</span>
                    <span style={{ color: "var(--ink-3)" }}>
                      <Icon name="chevronRight" size={18} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager offset={offset} limit={PAGE_SIZE} count={data.length} onChange={setOffset} noun="Candidates" />
          </>
        )}
      </div>

      {adding ? (
        <AddCandidateModal
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            setTerm("");
            setOffset(0);
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function AddCandidateModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [resume, setResume] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = touched && name.trim().length === 0 ? "Enter the candidate's name." : null;
  const emailError = touched && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "Enter a valid email address." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length === 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api<Candidate>("/api/candidates", {
        method: "POST",
        json: { name: name.trim(), email: email.trim(), resume_text: resume },
      });
      toast.success(`${name.trim()} was added.`);
      onCreated();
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
