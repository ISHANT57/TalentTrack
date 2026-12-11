"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { STAGE_LABEL } from "@/lib/stages";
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

export interface ExternalMove {
  id: string;
  from: Stage;
  to: Stage;
  seq: number;
}

function emptyColumns(counts: Record<Stage, number>): Columns {
  const columns = {} as Columns;
  for (const stage of STAGES) {
    columns[stage] = { items: [], total: counts[stage] ?? 0, loading: true, error: null };
  }
  return columns;
}

function neighbour(stage: Stage, step: -1 | 1): Stage | null {
  const index = STAGES.indexOf(stage) + step;
  return index < 0 || index >= STAGES.length ? null : STAGES[index];
}

export function Board({
  jobId,
  counts,
  selectedId,
  filter,
  externalMove,
  onOpen,
  onCountsChange,
}: {
  /** One job's pipeline, or every job's when null. */
  jobId: string | null;
  counts: Record<Stage, number>;
  selectedId: string | null;
  filter: string;
  /** A move made elsewhere (the side panel), so the card can follow without a reload. */
  externalMove: ExternalMove | null;
  onOpen: (applicationId: string) => void;
  onCountsChange: (counts: Record<Stage, number>) => void;
}) {
  const toast = useToast();
  const [columns, setColumns] = useState<Columns>(() => emptyColumns(counts));
  const [dragging, setDragging] = useState<{ id: string; from: Stage } | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const countsRef = useRef(counts);
  countsRef.current = counts;

  const loadStage = useCallback(
    async (stage: Stage, offset: number) => {
      setColumns((current) => ({ ...current, [stage]: { ...current[stage], loading: true, error: null } }));
      const scope = jobId ? `&job_id=${jobId}` : "";
      try {
        const rows = await api<ApplicationSummary[]>(
          `/api/applications?stage=${stage}&limit=${PAGE_SIZE}&offset=${offset}${scope}`,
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

  // Start over whenever the job changes.
  useEffect(() => {
    setColumns(emptyColumns(countsRef.current));
    for (const stage of STAGES) {
      void loadStage(stage, 0);
    }
  }, [jobId, loadStage]);

  // Tell the page when a move changed the per-stage totals, so the numbers above the board stay right.
  const reported = useRef(counts);
  useEffect(() => {
    const totals = Object.fromEntries(STAGES.map((stage) => [stage, columns[stage].total])) as Record<Stage, number>;
    if (STAGES.some((stage) => totals[stage] !== reported.current[stage])) {
      reported.current = totals;
      onCountsChange(totals);
    }
  }, [columns, onCountsChange]);

  // A move made in the side panel: the API already has it, so only the local columns follow.
  const lastSeq = useRef(0);
  useEffect(() => {
    if (!externalMove || externalMove.seq === lastSeq.current) {
      return;
    }
    lastSeq.current = externalMove.seq;
    const { id, from, to } = externalMove;
    setColumns((current) => {
      const card = current[from].items.find((item) => item.id === id) ?? current[to].items.find((item) => item.id === id);
      const alreadyThere = current[to].items.some((item) => item.id === id);
      return {
        ...current,
        [from]: {
          ...current[from],
          items: current[from].items.filter((item) => item.id !== id),
          total: from === to || alreadyThere ? current[from].total : Math.max(0, current[from].total - 1),
        },
        [to]: {
          ...current[to],
          items: card && !alreadyThere ? [{ ...card, stage: to }, ...current[to].items] : current[to].items,
          total: from === to || alreadyThere ? current[to].total : current[to].total + 1,
        },
      };
    });
  }, [externalMove]);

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

  const needle = filter.trim().toLowerCase();
  const visible = useMemo(() => {
    const result = {} as Record<Stage, ApplicationSummary[]>;
    for (const stage of STAGES) {
      result[stage] =
        needle === ""
          ? columns[stage].items
          : columns[stage].items.filter(
              (item) =>
                item.candidate_name.toLowerCase().includes(needle) ||
                item.candidate_email.toLowerCase().includes(needle) ||
                item.job_title.toLowerCase().includes(needle),
            );
    }
    return result;
  }, [columns, needle]);

  function onCardKey(event: KeyboardEvent, item: ApplicationSummary, stage: Stage) {
    if (event.key === "[" || event.key === "]") {
      const target = neighbour(stage, event.key === "[" ? -1 : 1);
      if (target) {
        event.preventDefault();
        void move(item.id, stage, target);
      }
    }
  }

  return (
    <div className="board-scroll">
      <div className="board" role="list" aria-label="Applications by stage">
        {STAGES.map((stage) => {
          const column = columns[stage];
          const style = { "--col": `var(--st-${stage})`, "--col-dot": `var(--st-${stage}-dot)` } as CSSProperties;
          return (
            <section
              key={stage}
              role="listitem"
              aria-label={`${STAGE_LABEL[stage]}, ${column.total} applications`}
              className={`column ${over === stage && dragging && dragging.from !== stage ? "over" : ""}`}
              style={style}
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
                <h3>{STAGE_LABEL[stage]}</h3>
                <span className="count tnum">{column.total}</span>
              </div>
              <div className="column-body">
                {column.loading && column.items.length === 0 ? (
                  <>
                    <Skeleton height={88} />
                    <Skeleton height={88} />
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
                ) : visible[stage].length === 0 ? (
                  <p className="empty-col">
                    {needle ? "No matches here." : `Nothing in ${STAGE_LABEL[stage].toLowerCase()}. Drop a card here.`}
                  </p>
                ) : (
                  visible[stage].map((item) => {
                    const previous = neighbour(stage, -1);
                    const next = neighbour(stage, 1);
                    return (
                      <article
                        key={item.id}
                        className={`app-card ${dragging?.id === item.id ? "dragging" : ""} ${saving.has(item.id) ? "saving" : ""}`}
                        aria-current={selectedId === item.id ? "true" : undefined}
                        draggable
                        onKeyDown={(event) => onCardKey(event, item, stage)}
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
                        <button className="card-open" onClick={() => onOpen(item.id)}>
                          <Avatar name={item.candidate_name} size="sm" />
                          <span className="grow">
                            <span className="name" style={{ display: "block" }}>
                              {item.candidate_name}
                            </span>
                            <span className="small subtle truncate" style={{ display: "block" }}>
                              {jobId ? item.candidate_email : item.job_title}
                            </span>
                          </span>
                        </button>
                        <div className="row between">
                          <span className="small subtle">{timeAgo(item.created_at)}</span>
                          {saving.has(item.id) ? (
                            <span className="spinner" role="status" aria-label="Saving" />
                          ) : (
                            <span className="move">
                              <button
                                className="btn ghost icon sm"
                                disabled={!previous}
                                onClick={() => previous && void move(item.id, stage, previous)}
                                aria-label={previous ? `Move ${item.candidate_name} back to ${STAGE_LABEL[previous]}` : "Already first stage"}
                              >
                                <Icon name="chevronLeft" size={16} strokeWidth={2.4} />
                              </button>
                              <button
                                className="btn ghost icon sm"
                                disabled={!next}
                                onClick={() => next && void move(item.id, stage, next)}
                                aria-label={next ? `Move ${item.candidate_name} forward to ${STAGE_LABEL[next]}` : "Already last stage"}
                              >
                                <Icon name="chevronRight" size={16} strokeWidth={2.4} />
                              </button>
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
                {!needle && column.items.length > 0 && column.items.length < column.total ? (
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
    </div>
  );
}
