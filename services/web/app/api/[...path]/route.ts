import { cookies } from "next/headers";
import { SESSION_COOKIE, forward, jsonError } from "@/lib/server";

interface Context {
  params: Promise<{ path: string[] }>;
}

// Every /api/* call from the browser is forwarded to core with the session token as a Bearer header.
// /api/auth/* has its own handlers, which Next picks before this catch-all.
async function proxy(request: Request, { params }: Context): Promise<Response> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return jsonError(401, "UNAUTHENTICATED", "missing or invalid token");
  }

  const { path } = await params;
  const search = new URL(request.url).search;
  const method = request.method;
  const body = method === "GET" || method === "HEAD" ? undefined : await request.text();
  const upstream = await forward(`/api/${path.map(encodeURIComponent).join("/")}${search}`, {
    method,
    body,
    token,
  });

  if (upstream.status === 401) {
    // The token expired or was rejected: drop the cookie so the next page load goes to sign in.
    (await cookies()).delete(SESSION_COOKIE);
  }
  return upstream;
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
