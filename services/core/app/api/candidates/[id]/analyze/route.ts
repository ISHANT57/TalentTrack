import { NextResponse } from "next/server";
import {
  AiRefusalError,
  analyzeResumeWithClaude,
  isLlmConfigured,
  llmModel,
} from "../../../../../../../src/modules/ai";
import {
  heuristicProfile,
  loadCandidateForAnalysis,
  normalizeFacts,
  saveProfile,
} from "../../../../../../../src/modules/matching";
import type { ResumeFacts } from "../../../../../../../src/modules/matching";
import { EDITORS, caller, forbidUnless } from "../../../../../src/access";
import { aiErrorResponse, aiRateLimit } from "../../../../../src/ai-http";
import { recordAudit } from "../../../../../src/audit";
import { notFound } from "../../../../../src/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Reads the candidate's resume into a profile: headline, summary, skills and years of experience.
// With ANTHROPIC_API_KEY set, Claude does the reading; without it, or when Claude declines, the built-in
// skill extractor does. Either way the result is cleaned before it is stored.
export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const forbidden = forbidUnless(request, EDITORS);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const who = caller(request);

  const candidate = await loadCandidateForAnalysis(who.companyId, id);
  if (!candidate) {
    return notFound("candidate");
  }

  let facts: ResumeFacts;
  let source: "claude" | "heuristic" = "heuristic";
  let model: string | null = null;
  let fallbackReason: string | null = null;

  if (candidate.resume_text.trim().length === 0) {
    facts = heuristicProfile("");
    fallbackReason = "the candidate has no resume text";
  } else if (!isLlmConfigured()) {
    facts = heuristicProfile(candidate.resume_text);
    fallbackReason = "AI is not configured";
  } else {
    const limited = await aiRateLimit(who.companyId);
    if (limited) {
      return limited;
    }
    try {
      facts = await analyzeResumeWithClaude(candidate.resume_text);
      source = "claude";
      model = llmModel();
    } catch (error) {
      if (!(error instanceof AiRefusalError)) {
        return aiErrorResponse(error);
      }
      facts = heuristicProfile(candidate.resume_text);
      fallbackReason = error.message;
    }
  }

  // The profile's skills count in matching straight away; the resume's vector does not change.
  const profile = await saveProfile(who.companyId, candidate.id, normalizeFacts(facts), source, model);
  await recordAudit({
    companyId: who.companyId,
    actorId: who.userId,
    action: "candidate.analyze",
    entityType: "candidate",
    entityId: candidate.id,
    details: { source, model, skills: profile.skills.length },
  });

  return NextResponse.json({ ...profile, fallback_reason: fallbackReason });
}
