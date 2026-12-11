import type { NextResponse } from "next/server";
import { errorResponse } from "./http";

export type Role = "admin" | "recruiter" | "interviewer";

// Who may change hiring data: jobs, candidates, tags, stages and bookings.
// Interviewers read everything in their company, write notes and offer interview slots.
export const EDITORS: readonly Role[] = ["admin", "recruiter"];
export const ADMINS: readonly Role[] = ["admin"];

export interface Caller {
  userId: string;
  companyId: string;
  role: string;
}

// proxy.ts overwrites these headers from the verified token on every /api request,
// so a client cannot set them itself.
export function caller(request: Request): Caller {
  return {
    userId: request.headers.get("x-auth-sub") ?? "",
    companyId: request.headers.get("x-auth-company-id") ?? "",
    role: request.headers.get("x-auth-role") ?? "",
  };
}

// A 403 response when the caller's role is not in `roles`, otherwise null.
export function forbidUnless(request: Request, roles: readonly Role[]): NextResponse | null {
  const role = request.headers.get("x-auth-role");
  if (role !== null && (roles as readonly string[]).includes(role)) {
    return null;
  }
  return errorResponse(403, "FORBIDDEN", `this action needs one of these roles: ${roles.join(", ")}`);
}
