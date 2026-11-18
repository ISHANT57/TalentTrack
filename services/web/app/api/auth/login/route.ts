import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_MAX_AGE, forward, jsonError } from "@/lib/server";

// Signs in against core and keeps the token in an httpOnly cookie, so page scripts never touch it.
export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  const upstream = await forward("/auth/login", { method: "POST", body });
  if (!upstream.ok) {
    return upstream;
  }

  let token: unknown;
  try {
    token = ((await upstream.json()) as { token?: unknown }).token;
  } catch {
    token = undefined;
  }
  if (typeof token !== "string") {
    return jsonError(502, "INTERNAL", "Sign in failed. Please try again.");
  }

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return Response.json({ ok: true });
}
