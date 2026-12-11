import { NextResponse } from "next/server";
import { answerWithClaude, isLlmConfigured } from "../../../../../../src/modules/ai";
import { buildAssistantContext } from "../../../../../../src/modules/matching";
import { caller } from "../../../../src/access";
import { aiErrorResponse, aiRateLimit } from "../../../../src/ai-http";
import { recordAudit } from "../../../../src/audit";
import { errorResponse, isUuid, notFound, validation } from "../../../../src/http";

interface AskBody {
  question?: unknown;
  job_id?: unknown;
  candidate_id?: unknown;
}

const MAX_QUESTION_LENGTH = 2000;

// Answers a recruiter's question from the company's own data: its pipeline, plus one job and its top
// matches and/or one candidate when their ids are given. Needs ANTHROPIC_API_KEY.
export async function POST(request: Request): Promise<NextResponse> {
  const who = caller(request);
  const body = ((await request.json().catch(() => null)) ?? {}) as AskBody;
  const { question, job_id, candidate_id } = body;

  if (typeof question !== "string" || question.trim().length === 0) {
    return validation("question is required");
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return validation(`question must be at most ${MAX_QUESTION_LENGTH} characters`);
  }
  if (job_id !== undefined && job_id !== null && !isUuid(job_id as string)) {
    return validation("job_id must be a valid UUID");
  }
  if (candidate_id !== undefined && candidate_id !== null && !isUuid(candidate_id as string)) {
    return validation("candidate_id must be a valid UUID");
  }
  const jobId = typeof job_id === "string" ? job_id : undefined;
  const candidateId = typeof candidate_id === "string" ? candidate_id : undefined;

  if (!isLlmConfigured()) {
    return errorResponse(503, "AI_UNAVAILABLE", "AI is not configured: set ANTHROPIC_API_KEY to use the assistant");
  }

  const context = await buildAssistantContext(who.companyId, { jobId, candidateId });
  if (!context.jobFound) {
    return notFound("job");
  }
  if (!context.candidateFound) {
    return notFound("candidate");
  }

  const limited = await aiRateLimit(who.companyId);
  if (limited) {
    return limited;
  }

  try {
    const { answer, model } = await answerWithClaude(question.trim(), context.text);
    await recordAudit({
      companyId: who.companyId,
      actorId: who.userId,
      action: "ai.ask",
      entityType: candidateId ? "candidate" : jobId ? "job" : "company",
      entityId: candidateId ?? jobId ?? null,
      details: { question: question.trim().slice(0, 200), job_id: jobId ?? null, candidate_id: candidateId ?? null, model },
    });
    return NextResponse.json({ answer, model, job_id: jobId ?? null, candidate_id: candidateId ?? null });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
