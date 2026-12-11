import type { NextResponse } from "next/server";
import { AiProviderError, AiRefusalError, AiUnavailableError } from "../../../src/modules/ai";
import { errorResponse } from "./http";
import { consume, positiveInt, tooManyRequests } from "./rate-limit";

// Claude calls cost money, so each company gets AI_REQUESTS_PER_HOUR of them. A 429 response, or null.
export async function aiRateLimit(companyId: string): Promise<NextResponse | null> {
  const perHour = positiveInt(process.env.AI_REQUESTS_PER_HOUR, 60);
  const state = await consume(`ai:${companyId}`, perHour, 3600);
  return state.allowed ? null : tooManyRequests(state);
}

// Maps an error from the ai module to the API's error shape. Anything else is rethrown.
export function aiErrorResponse(error: unknown): NextResponse {
  if (error instanceof AiUnavailableError) {
    return errorResponse(503, "AI_UNAVAILABLE", error.message);
  }
  if (error instanceof AiRefusalError) {
    return errorResponse(422, "AI_ERROR", error.message);
  }
  if (error instanceof AiProviderError) {
    return error.status === 429
      ? errorResponse(429, "RATE_LIMITED", error.message)
      : errorResponse(502, "AI_ERROR", error.message);
  }
  throw error;
}
