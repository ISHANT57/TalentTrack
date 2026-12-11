"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { AiStatus, AskAnswer, CandidateProfile, JobMatches } from "@/lib/types";
import { Icon } from "./Icon";
import { useMe } from "./Session";
import { useToast } from "./Toast";
import { Alert, Avatar, Button, ErrorState, Skeleton, StageBadge } from "./ui";

/* ---------- Best matches for a job ---------- */

// The company's best candidates for a job. Scores come from TalentTrack's own matching, never from the AI
// model, so nothing written into a resume can move a candidate up.
export function BestMatches({ jobId }: { jobId: string }) {
  const { data, error, loading, reload } = useQuery<JobMatches>(`/api/jobs/${jobId}/matches?limit=8`);

  return (
    <section aria-labelledby="matches-title">
      <h3 className="section-title" id="matches-title">
        <span className="row" style={{ gap: 8 }}>
          <Icon name="sparkle" size={17} />
          Best matches
        </span>
      </h3>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <div className="stack tight" role="status" aria-label="Finding the best matches">
          <Skeleton height={52} />
          <Skeleton height={52} />
          <Skeleton height={52} />
        </div>
      ) : !data || data.matches.length === 0 ? (
        <p className="muted">No candidate with a resume yet. Matches appear as people apply or are added.</p>
      ) : (
        <>
          <p className="small subtle" style={{ marginBottom: 8 }}>
            {data.job_skills.length > 0
              ? `Ranked on resume similarity and these skills from the job: ${data.job_skills.join(", ")}.`
              : "Ranked on resume similarity. Name skills in the job description to rank on them too."}
          </p>
          <ul className="list">
            {data.matches.map((match) => (
              <li key={match.candidate_id}>
                <Link className="list-row" href={`/candidates?c=${match.candidate_id}`}>
                  <Avatar name={match.name} size="sm" />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="title truncate" style={{ display: "block" }}>
                      {match.name}
                    </span>
                    <span className="small subtle truncate" style={{ display: "block" }}>
                      {match.matched_skills.length > 0
                        ? `Shows ${match.matched_skills.join(", ")}`
                        : "No named skills from the job"}
                      {match.missing_skills.length > 0 ? ` · lacks ${match.missing_skills.join(", ")}` : ""}
                    </span>
                  </span>
                  {match.stage ? <StageBadge stage={match.stage} /> : <span className="pill">Not applied</span>}
                  <span
                    className="tnum"
                    style={{ fontWeight: 800, minWidth: 44, textAlign: "right" }}
                    aria-label={`Match score ${match.score} out of 100`}
                  >
                    {match.score}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* ---------- AI profile for a candidate ---------- */

export function AiProfile({ candidateId }: { candidateId: string }) {
  const me = useMe();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useQuery<CandidateProfile>(`/api/candidates/${candidateId}/profile`);
  const [analyzing, setAnalyzing] = useState(false);
  const canAnalyze = me.role !== "interviewer";
  const notAnalyzed = error?.status === 404;

  async function analyze() {
    setAnalyzing(true);
    try {
      const profile = await api<CandidateProfile>(`/api/candidates/${candidateId}/analyze`, { method: "POST" });
      setData(() => profile);
      reload();
      toast.success(profile.source === "claude" ? "Resume analysed with Claude." : "Resume analysed with the built-in extractor.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <section aria-labelledby="ai-profile-title">
      <h3 className="section-title" id="ai-profile-title">
        <span className="row" style={{ gap: 8 }}>
          <Icon name="sparkle" size={17} />
          AI profile
        </span>
        {canAnalyze ? (
          <Button variant="secondary" size="sm" icon="sparkle" onClick={analyze} loading={analyzing} disabled={analyzing}>
            {data ? "Analyse again" : "Analyse resume"}
          </Button>
        ) : null}
      </h3>
      {error && !notAnalyzed ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && !data ? (
        <Skeleton height={90} />
      ) : !data ? (
        <p className="muted">
          {canAnalyze
            ? "Not analysed yet. Analysing reads the resume into a headline, summary, skills and years of experience."
            : "Not analysed yet. A recruiter or admin can analyse this resume."}
        </p>
      ) : (
        <div className="stack tight">
          {data.headline ? <p style={{ fontWeight: 700 }}>{data.headline}</p> : null}
          {data.summary ? <p className="muted">{data.summary}</p> : null}
          {data.skills.length > 0 ? (
            <ul className="row wrap" style={{ listStyle: "none", padding: 0, margin: 0, gap: 6 }} aria-label="Skills">
              {data.skills.map((skill) => (
                <li key={skill} className="pill">
                  {skill}
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">No skills found in the resume.</p>
          )}
          <p className="small subtle">
            {data.years_experience !== null ? `${data.years_experience} years of experience · ` : ""}
            {data.source === "claude" ? `Read by ${data.model ?? "Claude"}` : "Read by the built-in skill extractor"} ·{" "}
            {formatDate(data.analyzed_at)}
          </p>
        </div>
      )}
    </section>
  );
}

/* ---------- Ask AI ---------- */

const SUGGESTIONS = [
  "Which candidates are the strongest fit, and why?",
  "What skills are most of the applicants missing?",
  "Summarise where this pipeline is stuck.",
];

export function AskAi({ jobId, candidateId, compact }: { jobId?: string; candidateId?: string; compact?: boolean }) {
  const { data: status } = useQuery<AiStatus>("/api/ai/status");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<AskAnswer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function ask(event?: FormEvent, preset?: string) {
    event?.preventDefault();
    const text = (preset ?? question).trim();
    if (text.length === 0) {
      setProblem("Type a question first.");
      return;
    }
    if (text.length > 2000) {
      setProblem("Questions can be up to 2,000 characters.");
      return;
    }
    if (preset) {
      setQuestion(preset);
    }
    setAsking(true);
    setProblem(null);
    setAnswer(null);
    try {
      setAnswer(
        await api<AskAnswer>("/api/ai/ask", {
          method: "POST",
          json: { question: text, job_id: jobId ?? null, candidate_id: candidateId ?? null },
        }),
      );
    } catch (caught) {
      setProblem(
        caught instanceof ApiError && caught.code === "AI_UNAVAILABLE"
          ? "The assistant is off: an admin needs to set ANTHROPIC_API_KEY on the server."
          : errorMessage(caught),
      );
    } finally {
      setAsking(false);
    }
  }

  if (status && !status.assistant) {
    return compact ? null : (
      <Alert kind="info">
        The assistant needs an Anthropic API key. Set <code>ANTHROPIC_API_KEY</code> on the server to turn it on. Matching
        and the built-in resume extractor work without it.
      </Alert>
    );
  }

  return (
    <section aria-labelledby="ask-title" className="stack tight">
      <h3 className="section-title" id="ask-title">
        <span className="row" style={{ gap: 8 }}>
          <Icon name="sparkle" size={17} />
          Ask AI
        </span>
      </h3>
      <form onSubmit={ask} className="stack tight" noValidate>
        <label className="sr-only" htmlFor={`ask-${jobId ?? candidateId ?? "all"}`}>
          Your question
        </label>
        <textarea
          id={`ask-${jobId ?? candidateId ?? "all"}`}
          className="input"
          rows={compact ? 2 : 3}
          maxLength={2000}
          placeholder={jobId ? "Ask about this job's candidates" : candidateId ? "Ask about this candidate" : "Ask about your hiring"}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-invalid={problem ? true : undefined}
        />
        <div className="row wrap" style={{ gap: 8 }}>
          <Button type="submit" icon="sparkle" loading={asking} disabled={asking}>
            Ask
          </Button>
          {!compact
            ? SUGGESTIONS.map((suggestion) => (
                <Button key={suggestion} variant="ghost" size="sm" disabled={asking} onClick={() => void ask(undefined, suggestion)}>
                  {suggestion}
                </Button>
              ))
            : null}
        </div>
      </form>
      {problem ? <p className="field-error">{problem}</p> : null}
      {asking ? (
        <div role="status" aria-label="Thinking">
          <Skeleton height={14} width="90%" />
          <Skeleton height={14} width="75%" style={{ marginTop: 8 }} />
        </div>
      ) : null}
      {answer ? (
        <div className="card" style={{ padding: 16 }} aria-live="polite">
          <p className="resume" style={{ margin: 0 }}>
            {answer.answer}
          </p>
          <p className="small subtle" style={{ marginTop: 10 }}>
            Answered by {answer.model} from your company&apos;s data. Check important details before acting on them.
          </p>
        </div>
      ) : null}
    </section>
  );
}
