// Server-only helpers shared by the route handlers. Never import this from a client component.

export const SESSION_COOKIE = "tt_session";
export const SESSION_MAX_AGE = 60 * 60 * 24; // matches the 24h lifetime of the core token

export function coreUrl(): string {
  return (process.env.CORE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

// Forwards a request to core and returns its answer unchanged, so the browser sees core's error format.
export async function forward(
  path: string,
  init: { method: string; body?: string; token?: string },
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (init.body !== undefined && init.body.length > 0) {
    headers["content-type"] = "application/json";
  }
  if (init.token) {
    headers.authorization = `Bearer ${init.token}`;
  }
  try {
    const upstream = await fetch(`${coreUrl()}${path}`, {
      method: init.method,
      headers,
      body: init.body && init.body.length > 0 ? init.body : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const text = await upstream.text();
    return new Response(text.length > 0 ? text : null, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return jsonError(502, "INTERNAL", "The TalentTrack API is not reachable right now. Please try again shortly.");
  }
}
