"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { STAGE_BLURB, STAGE_COLOR, STAGE_LABEL } from "@/lib/stages";
import { STAGES, type ApplicationSummary, type Stage } from "@/lib/types";
import { Icon } from "./Icon";
import { useToast } from "./Toast";
import { Avatar, Button, Skeleton } from "./ui";

const PAGE_SIZE = 30;

interface Column {
  items: ApplicationSummary[];
  total: number;
  loading: boolean;
  error: string | null;
}

type Columns = Record<Stage, Column>;

function emptyColumns(counts: Record<Stage, number>): Columns {
  const columns = {} as Columns;
  for (const stage of STAGES) {
    columns[stage] = { items: [], total: counts[stage] ?? 0, loading: true, error: null };
  }
  return columns;
}

export function Board({
  jobId,
  counts,
  onCountsChange,
}: {
  jobId: string;
  counts: Record<Stage, number>;
  onCountsChange: (counts: Record<Stage, number>) => void;
}) {
  const toast = useToast();
  const [columns, setColumns] = useState<Columns>(() => emptyColumns(counts));
  const [dragging, setDragging] = useState<{ id: string; from: Stage } | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  const loadStage = useCallback(
    async (stage: Stage, offset: number) => {
      setColumns((current) => ({ ...current, [stage]: { ...current[stage], loading: true, error: null } }));
      try {
        const rows = await api<ApplicationSummary[]>(
          `/api/applications?job_id=${jobId}&stage=${stage}&limit=${PAGE_SIZE}&offset=${offset}`,
        );
        setColumns((current) => ({
          ...current,
          [stage]: {
            ...current[stage],
            items: offset === 0 ? rows : [...current[stage].items, ...rows],
            loading: false,
          },
        }));
      } catch (caught) {
        setColumns((current) => ({
          ...current,
          [stage]: { ...current[stage], loading: false, error: errorMessage(caught) },
        }));
      }
    },
    [jobId],
  );

  useEffect(() => {
    for (const stage of STAGES) {
      void loadStage(stage, 0);
    }
  }, [loadStage]);

  // Tell the page when a move changed the per-stage totals, so its header stays in step.
  const reported = useRef(counts);
  useEffect(() => {
    const totals = Object.fromEntries(STAGES.map((stage) => [stage, columns[stage].total])) as Record<Stage, number>;
    if (STAGES.some((stage) => totals[stage] !== reported.current[stage])) {
      reported.current = totals;
      onCountsChange(totals);
    }
  }, [columns, onCountsChange]);

  async function move(applicationId: string, from: Stage, to: Stage) {
    if (from === to) {
      return;
    }
    const card = columnsRef.current[from].items.find((item) => item.id === applicationId);
    if (!card) {
      return;
    }

    // Optimistic: the card jumps to its new column at once and is put back if the server says no.
    setSaving((current) => new Set(current).add(applicationId));
    setColumns((current) => ({
      ...current,
      [from]: {
        ...current[from],
        items: current[from].items.filter((item) => item.id !== applicationId),
        total: Math.max(0, current[from].total - 1),
      },
      [to]: { ...current[to], items: [{ ...card, stage: to }, ...current[to].items], total: current[to].total + 1 },
    }));

    try {
      await api(`/api/applications/${applicationId}`, { method: "PATCH", json: { stage: to } });
      toast.success(`${card.candidate_name} moved to ${STAGE_LABEL[to]}.`);
    } catch (caught) {
      setColumns((current) => ({
        ...current,
        [to]: {
          ...current[to],
          items: current[to].items.filter((item) => item.id !== applicationId),
          total: Math.max(0, current[to].total - 1),
        },
        [from]: { ...current[from], items: [card, ...current[from].items], total: current[from].total + 1 },
      }));
      toast.error(`Could not move ${card.candidate_name}. ${errorMessage(caught)}`);
    } finally {
      setSaving((current) => {
        const next = new Set(current);
        next.delete(applicationId);
        return next;
      });
    }
  }

  return (
    <div className="board-scroll">
      <div className="board" role="list" aria-label="Applications by stage">
        {STAGES.map((stage) => {
          const column = columns[stage];
          return (
            <section
              key={stage}
              role="listitem"
              aria-label={`${STAGE_LABEL[stage]}, ${column.total} applications`}
              className={`column ${over === stage && dragging && dragging.from !== stage ? "over" : ""}`}
              style={{ "--col": STAGE_COLOR[stage] } as React.CSSProperties}
              onDragOver={(event) => {
                if (dragging) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setOver(stage);
                }
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setOver((current) => (current === stage ? null : current));
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragging) {
                  void move(dragging.id, dragging.from, stage);
                }
                setDragging(null);
                setOver(null);
              }}
            >
              <div className="column-head">
                <h3 title={STAGE_BLURB[stage]}>{STAGE_LABEL[stage]}</h3>
                <span className="count tnum">{column.total}</span>
              </div>
              <div className="column-body">
                {column.loading && column.items.length === 0 ? (
                  <>
                    <Skeleton height={92} />
                    <Skeleton height={92} />
                  </>
                ) : column.error ? (
                  <div className="stack tight" style={{ padding: 8 }}>
                    <p className="small" style={{ color: "var(--danger)" }}>
                      {column.error}
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => void loadStage(stage, 0)}>
                      Retry
                    </Button>
                  </div>
                ) : column.items.length === 0 ? (
                  <p className="empty-col">Nothing in {STAGE_LABEL[stage].toLowerCase()}. Drop a card here.</p>
                ) : (
                  column.items.map((item) => (
                    <article
                      key={item.id}
                      className={`app-card ${dragging?.id === item.id ? "dragging" : ""} ${saving.has(item.id) ? "saving" : ""}`}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", item.id);
                        setDragging({ id: item.id, from: stage });
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                    >
                      <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
                        <Avatar name={item.candidate_name} size="sm" />
                        <div className="grow">
                          <Link href={`/applications/${item.id}`} className="name truncate" style={{ display: "block" }}>
                            {item.candidate_name}
                          </Link>
                          <p className="small subtle truncate" title={item.candidate_email}>
                            {item.candidate_email}
                          </p>
                        </div>
                      </div>
                      <div className="row between">
                        <span className="small subtle">Applied {timeAgo(item.created_at)}</span>
                        {saving.has(item.id) ? <span className="spinner" role="status" aria-label="Saving" /> : null}
                      </div>
                      <div>
                        <label className="sr-only" htmlFor={`move-${item.id}`}>
                          Move {item.candidate_name} to stage
                        </label>
                        <select
                          id={`move-${item.id}`}
                          className="select sm"
                          value={item.stage}
                          onChange={(event) => void move(item.id, stage, event.target.value as Stage)}
                          disabled={saving.has(item.id)}
                        >
                          {STAGES.map((option) => (
                            <option key={option} value={option}>
                              {option === stage ? `Stage: ${STAGE_LABEL[option]}` : `Move to ${STAGE_LABEL[option]}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </article>
                  ))
                )}
                {column.items.length > 0 && column.items.length < column.total ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={column.loading}
                    onClick={() => void loadStage(stage, column.items.length)}
                  >
                    Show more ({column.total - column.items.length})
                  </Button>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      <p className="small subtle row" style={{ marginTop: 10, gap: 6 }}>
        <Icon name="grip" size={14} />
        Drag a card to another column, or use the menu on a card to move it.
      </p>
    </div>
  );
}
