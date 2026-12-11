import { NextResponse } from "next/server";
import { pool, verifyPassword, signToken } from "@talenttrack/shared";
import { recordAudit } from "../../../src/audit";
import { check, clientIp, consume, positiveInt, reset, tooManyRequests } from "../../../src/rate-limit";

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

  // Failed attempts are counted per address and email. Once there are too many, every
  // attempt is refused until the window ends, even with the right password, so a
  // password cannot be guessed by trying many in a row.
  const maxFailures = positiveInt(process.env.LOGIN_MAX_FAILURES, 10);
  const lockoutSeconds = positiveInt(process.env.LOGIN_LOCKOUT_SECONDS, 900);
  const limitKey = `login:${clientIp(request)}:${email.trim().toLowerCase()}`;
  const state = await check(limitKey, maxFailures, lockoutSeconds);
  if (!state.allowed) {
    return tooManyRequests(state);
  }

  const result = await pool.query(
    "SELECT id, company_id, role, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = result.rows[0] as
    | { id: string; company_id: string; role: string; password_hash: string }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    await consume(limitKey, maxFailures, lockoutSeconds);
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "invalid credentials" } },
      { status: 401 },
    );
  }

  await reset(limitKey);
  await recordAudit({
    companyId: user.company_id,
    actorId: user.id,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
  });
  const token = await signToken({ sub: user.id, company_id: user.company_id, role: user.role });
  return NextResponse.json({ token });
}
