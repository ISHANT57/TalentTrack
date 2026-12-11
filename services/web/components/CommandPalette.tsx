"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import type { Candidate, Job } from "@/lib/types";
import { Icon, type IconName } from "./Icon";
import { Avatar, Kbd } from "./ui";

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon: IconName;
  run: () => void;
}

interface Item {
  key: string;
  group: "Actions" | "Jobs" | "Candidates";
  title: string;
  subtitle?: string;
  icon?: IconName;
  avatar?: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({
  actions,
  onClose,
  onNavigate,
}: {
  actions: PaletteAction[];
  onClose: () => void;
  onNavigate: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const debounced = useDebounced(query.trim(), 180);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  // Live results for jobs and candidates. A newer query makes an older answer stale, so it is dropped.
  useEffect(() => {
    if (debounced.length === 0) {
      setJobs([]);
      setCandidates([]);
      setSearching(false);
      return;
    }
    let current = true;
    setSearching(true);
    const q = encodeURIComponent(debounced);
    Promise.allSettled([
      api<Job[]>(`/api/jobs?q=${q}&limit=5&order=desc`),
      api<Candidate[]>(`/api/candidates/search?q=${q}&limit=5`),
    ]).then(([jobResult, candidateResult]) => {
      if (!current) {
        return;
      }
      setJobs(jobResult.status === "fulfilled" ? jobResult.value : []);
      setCandidates(candidateResult.status === "fulfilled" ? candidateResult.value : []);
      setSearching(false);
    });
    return () => {
      current = false;
    };
  }, [debounced]);

  const items = useMemo<Item[]>(() => {
    const needle = query.trim().toLowerCase();
    const matchingActions = actions
      .filter((action) => needle === "" || action.label.toLowerCase().includes(needle))
      .map<Item>((action) => ({
        key: `a-${action.id}`,
        group: "Actions",
        title: action.label,
        icon: action.icon,
        hint: action.hint,
        run: action.run,
      }));
    const jobItems = jobs.map<Item>((job) => ({
      key: `j-${job.id}`,
      group: "Jobs",
      title: job.title,
      subtitle: job.status === "open" ? "Open job" : "Closed job",
      icon: "briefcase",
      run: () => onNavigate(`/jobs?j=${job.id}`),
    }));
    const candidateItems = candidates.map<Item>((candidate) => ({
      key: `c-${candidate.id}`,
      group: "Candidates",
      title: candidate.name,
      subtitle: candidate.email,
      avatar: candidate.name,
      run: () => onNavigate(`/candidates?c=${candidate.id}`),
    }));
    // Matches in the data come first when the user typed something; plain actions first otherwise.
    return needle === "" ? matchingActions : [...candidateItems, ...jobItems, ...matchingActions];
  }, [actions, candidates, jobs, onNavigate, query]);

  useEffect(() => setSelected(0), [query, jobs, candidates]);

  useEffect(() => {
    document.getElementById(`${listId}-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [listId, selected]);

  function choose(item: Item | undefined) {
    if (!item) {
      return;
    }
    onClose();
    item.run();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected((current) => (items.length === 0 ? 0 : (current + 1) % items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected((current) => (items.length === 0 ? 0 : (current - 1 + items.length) % items.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(items[selected]);
    }
  }

  let lastGroup = "";
  return (
    <div
      className="palette-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Icon name="search" size={20} />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items.length > 0 ? `${listId}-${selected}` : undefined}
            aria-label="Search jobs and candidates, or run a command"
            placeholder="Search jobs and candidates, or type a command"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
          {searching ? <span className="spinner" role="status" aria-label="Searching" /> : <Kbd>Esc</Kbd>}
        </div>

        <div className="palette-list" id={listId} role="listbox">
          {items.length === 0 ? (
            <p className="muted" style={{ padding: "28px 16px", textAlign: "center" }}>
              {searching ? "Searching…" : `Nothing matches “${query.trim()}”.`}
            </p>
          ) : (
            items.map((item, index) => {
              const heading = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              return (
                <div key={item.key} style={{ display: "contents" }}>
                  {heading ? <p className="palette-group">{heading}</p> : null}
                  <button
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === selected}
                    className="palette-item"
                    onMouseMove={() => setSelected(index)}
                    onClick={() => choose(item)}
                  >
                    {item.avatar ? (
                      <Avatar name={item.avatar} size="sm" />
                    ) : (
                      <span className="pi">
                        <Icon name={item.icon ?? "arrowRight"} size={17} />
                      </span>
                    )}
                    <span className="grow">
                      <span className="t truncate" style={{ display: "block" }}>
                        {item.title}
                      </span>
                      {item.subtitle ? (
                        <span className="small muted truncate" style={{ display: "block" }}>
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                    {item.hint ? <span className="small subtle">{item.hint}</span> : null}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="palette-foot">
          <span className="row" style={{ gap: 6 }}>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to move
          </span>
          <span className="row" style={{ gap: 6 }}>
            <Kbd>Enter</Kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}
