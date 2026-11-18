import { NextResponse } from "next/server";
import { pool, verifyPassword, signToken } from "@cps-template/shared";

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  const { email, password } = body;

  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "email and password are required" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    "SELECT id, company_id, role, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = result.rows[0] as
    | { id: string; company_id: string; role: string; password_hash: string }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "invalid credentials" } },
      { status: 401 },
    );
  }

  const token = await signToken({ sub: user.id, company_id: user.company_id, role: user.role });
  return NextResponse.json({ token });
}
