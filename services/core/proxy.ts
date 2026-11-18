import { NextResponse, type NextRequest } from "next/server";
import { verifyToken } from "@cps-template/shared";

// Next.js 16 renamed the `middleware.ts` file convention to `proxy.ts`
// (middleware.ts is deprecated and prints a warning — verified against the
// installed next@16.3.5 source and its bundled docs, not assumed). Proxy
// defaults to the Node.js runtime here, not Edge, so importing
// @cps-template/shared (which transitively touches `pg`) is safe.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : undefined;

  if (!token) {
    return unauthenticated();
  }

  try {
    const claims = await verifyToken(token);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-auth-sub", claims.sub);
    requestHeaders.set("x-auth-company-id", claims.company_id);
    requestHeaders.set("x-auth-role", claims.role);
    return NextResponse.next({ request: { headers: requestHeaders } });
  } catch {
    return unauthenticated();
  }
}

function unauthenticated(): NextResponse {
  return NextResponse.json(
    { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
    { status: 401 },
  );
}

export const config = {
  matcher: "/api/:path*",
};
