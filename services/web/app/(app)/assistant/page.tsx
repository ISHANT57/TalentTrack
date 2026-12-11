"use client";

import { useState } from "react";
import { AskAi } from "@/components/AiPanels";
import { PageHeader } from "@/components/ui";
import { useQuery } from "@/lib/hooks";
import type { Job } from "@/lib/types";

// Ask questions about the whole pipeline, or narrow them to one job and its best matches.
export default function AssistantPage() {
  const { data: jobs } = useQuery<Job[]>("/api/jobs?status=open&order=desc&limit=200");
  const [jobId, setJobId] = useState("");

  return (
    <>
      <PageHeader
        eyebrow="AI"
        title="Assistant"
        sub="Answers come from your company's own jobs, candidates and notes. Match scores are computed by TalentTrack, not by the model."
      />
      <div className="card stack" style={{ padding: 20, maxWidth: 820 }}>
        <div className="field">
          <label htmlFor="assistant-job">Focus on a job (optional)</label>
          <select id="assistant-job" className="select" value={jobId} onChange={(event) => setJobId(event.target.value)}>
            <option value="">Whole pipeline</option>
            {(jobs ?? []).map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
          <p className="hint">With a job selected, the assistant also sees its top candidate matches.</p>
        </div>
        <AskAi key={jobId || "all"} jobId={jobId || undefined} />
      </div>
    </>
  );
}
