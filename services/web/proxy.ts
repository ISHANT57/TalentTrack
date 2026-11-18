import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "tt_session";

// Page guard. It only checks that a session cookie exists; core verifies the token on every API call,
// and a rejected token sends the browser back here.
export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (pathname === "/login") {
    return hasSession ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (!hasSession) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/jobs/:path*", "/candidates/:path*", "/applications/:path*"],
};
