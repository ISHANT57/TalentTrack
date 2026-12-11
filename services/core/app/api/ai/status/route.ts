import { NextResponse } from "next/server";
import { isLlmConfigured, llmModel } from "../../../../../../src/modules/ai";

// What the AI features can do right now, so the web app can show or hide them.
export async function GET(): Promise<NextResponse> {
  const llm = isLlmConfigured();
  return NextResponse.json({
    llm_configured: llm,
    model: llm ? llmModel() : null,
    resume_analysis: llm ? "claude" : "built-in skill extractor",
    assistant: llm,
    matching: "local embeddings and skill overlap (always on, no provider needed)",
  });
}
