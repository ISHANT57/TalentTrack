"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { CandidatePanel } from "@/components/CandidatePanel";
import { Icon } from "@/components/Icon";
import { Avatar, Button, EmptyState, ErrorState, PageHeader, Pager, Skeleton } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { formatDate } from "@/lib/format";
import { useDebounced, useQuery } from "@/lib/hooks";
import { useUrlState } from "@/lib/useUrlState";
import type { Candidate } from "@/lib/types";

const PAGE_SIZE = 20;

export default function CandidatesPage() {
  return (
    <Suspense fallback={null}>
      <Candidates />
    </Suspense>
  );
}

function Candidates() {
  const workspace = useWorkspace();
  const [selected, setSelected] = useUrlState("c");
  const [term, setTerm] = useState("");
  const [offset, setOffset] = useState(0);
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
  const candidates = data ?? [];

  useEffect(() => {
    if (workspace.version > 0) {
      setTerm("");
      setOffset(0);
      reload();
    }
  }, [workspace.version, reload]);

  const closePanel = useCallback(() => setSelected(null), [setSelected]);

  return (
    <div className="page wide">
      <PageHeader eyebrow="People" title="Candidates" sub="Search everyone who has applied. Resumes are searchable too." />

      <div className="split">
        <div className="split-list">
          <div className="toolbar">
            <div className="search">
              <Icon name="search" size={17} />
              <input
                className="input"
                type="search"
                placeholder="Search name, email or resume"
                aria-label="Search candidates"
                value={term}
                onChange={(event) => {
                  setTerm(event.target.value);
                  setOffset(0);
                }}
              />
            </div>
          </div>
          {searching && data ? (
            <p className="small muted" role="status" style={{ marginBottom: 8 }}>
              {candidates.length === 0
                ? "No matches"
                : `${candidates.length}${candidates.length === PAGE_SIZE ? "+" : ""} ${candidates.length === 1 ? "match" : "matches"}`}
            </p>
          ) : null}

          {error ? (
            <div className="card">
              <ErrorState message={error.message} onRetry={reload} />
            </div>
          ) : loading && !data ? (
            <div className="stack tight" role="status" aria-label="Loading candidates">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} height={64} style={{ borderRadius: 14 }} />
              ))}
            </div>
          ) : candidates.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={searching ? "search" : "users"}
                title={searching ? `Nobody matches “${query}”` : "No candidates yet"}
                action={
                  searching ? (
                    <Button variant="secondary" onClick={() => setTerm("")}>
                      Clear search
                    </Button>
                  ) : (
                    <Button icon="plus" onClick={workspace.addCandidate}>
                      Add the first candidate
                    </Button>
                  )
                }
              >
                {searching
                  ? "Check the spelling, or try part of an email address or a skill from their resume."
                  : "Candidates appear here when they apply, or when you add them yourself."}
              </EmptyState>
            </div>
          ) : (
            <>
              <ul className="stack tight" style={{ listStyle: "none", padding: 0, margin: 0, opacity: loading ? 0.6 : 1 }}>
                {candidates.map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      className="item"
                      aria-current={selected === candidate.id ? "true" : undefined}
                      onClick={() => setSelected(candidate.id)}
                    >
                      <Avatar name={candidate.name} />
                      <span className="grow">
                        <span className="title truncate" style={{ display: "block" }}>
                          {candidate.name}
                        </span>
                        <span className="small muted truncate" style={{ display: "block" }}>
                          {candidate.email}
                        </span>
                      </span>
                      <span className="small subtle">{formatDate(candidate.created_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pager offset={offset} limit={PAGE_SIZE} count={candidates.length} onChange={setOffset} noun="Candidates" />
            </>
          )}
        </div>

        <aside className={`split-panel ${selected ? "" : "split-empty-wrap"}`} aria-label="Candidate details">
          {selected ? (
            <CandidatePanel id={selected} onClose={closePanel} />
          ) : (
            <div className="split-empty">
              <EmptyState icon="users" title="Select a candidate">
                Their resume, applications and tags open here, without leaving the list.
              </EmptyState>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
