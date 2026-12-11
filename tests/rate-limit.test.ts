import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { ACME_ADMIN, CORE_URL, NORTHWIND_ADMIN, authHeader, login, queryDb } from "./helpers.js";

// Each test uses its own made-up client address, so the counters never collide with other tests.
function address(): string {
  return `203.0.113.${Math.floor(Math.random() * 250) + 1}-${randomUUID().slice(0, 6)}`;
}

function attempt(ip: string, email: string, password: string) {
  return request(CORE_URL).post("/auth/login").set("X-Forwarded-For", ip).send({ email, password });
}

// A throwaway user that shares the seeded admin's password hash (password123).
function createUser(): string {
  const email = `lock-${randomUUID().slice(0, 8)}@acme.test`;
  queryDb(
    `INSERT INTO users (company_id, email, password_hash, role)
     SELECT company_id, '${email}', password_hash, 'recruiter' FROM users WHERE email = '${ACME_ADMIN.email}'`,
  );
  return email;
}

describe("sign-in rate limit", () => {
  it("refuses with 429 RATE_LIMITED and a Retry-After header after 10 failed attempts", async () => {
    const ip = address();
    const email = `nobody-${randomUUID().slice(0, 8)}@example.test`;
    for (let i = 0; i < 10; i += 1) {
      const response = await attempt(ip, email, "wrong");
      expect(response.status).toBe(401);
    }
    const blocked = await attempt(ip, email, "wrong");
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("keeps refusing a locked-out account even with the right password", async () => {
    const ip = address();
    const email = createUser();
    for (let i = 0; i < 10; i += 1) {
      await attempt(ip, email, "wrong");
    }
    const blocked = await attempt(ip, email, "password123");
    expect(blocked.status).toBe(429);
  });

  it("clears the failure count after a successful sign-in", async () => {
    const ip = address();
    const email = createUser();
    for (let i = 0; i < 9; i += 1) {
      await attempt(ip, email, "wrong");
    }
    expect((await attempt(ip, email, "password123")).status).toBe(200);
    for (let i = 0; i < 9; i += 1) {
      expect((await attempt(ip, email, "wrong")).status).toBe(401);
    }
  });

  it("counts each address separately", async () => {
    const email = createUser();
    const first = address();
    for (let i = 0; i < 10; i += 1) {
      await attempt(first, email, "wrong");
    }
    expect((await attempt(first, email, "password123")).status).toBe(429);
    expect((await attempt(address(), email, "password123")).status).toBe(200);
  });
});

describe("public apply limits and validation", () => {
  let openJobId: string;
  let closedJobId: string;

  beforeAll(async () => {
    const admin = await login(NORTHWIND_ADMIN);
    const open = await request(CORE_URL).post("/api/jobs").set(authHeader(admin)).send({ title: "Apply limit job" });
    const closed = await request(CORE_URL).post("/api/jobs").set(authHeader(admin)).send({ title: "Closed job" });
    await request(CORE_URL).patch(`/api/jobs/${closed.body.id}`).set(authHeader(admin)).send({ status: "closed" });
    openJobId = open.body.id;
    closedJobId = closed.body.id;
  });

  const apply = (ip: string, body: Record<string, unknown>) =>
    request(CORE_URL).post("/public/apply").set("X-Forwarded-For", ip).send(body);

  it("answers 404 for a malformed job id instead of a 500", async () => {
    const response = await apply(address(), { job_id: "not-a-uuid", name: "A", email: "a@example.test" });
    expect(response.status).toBe(404);
  });

  it("answers 409 CONFLICT for a closed job", async () => {
    const response = await apply(address(), { job_id: closedJobId, name: "A", email: "a@example.test" });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
  });

  it("rejects an invalid email or an oversized resume with 400 VALIDATION", async () => {
    const badEmail = await apply(address(), { job_id: openJobId, name: "A", email: "not-an-email" });
    expect(badEmail.status).toBe(400);
    const bigResume = await apply(address(), {
      job_id: openJobId,
      name: "A",
      email: "a@example.test",
      resume_text: "x".repeat(50_001),
    });
    expect(bigResume.status).toBe(400);
  });

  it("refuses with 429 once an address has used up its hourly applications", async () => {
    const ip = address();
    // Fill the window far past any configured hourly limit, as if this address had already sent that many.
    queryDb(`INSERT INTO rate_limits (key, window_start, count) VALUES ('apply:${ip}', now(), 1000000)`);
    const response = await apply(ip, { job_id: openJobId, name: "A", email: "a@example.test" });
    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe("RATE_LIMITED");
  });
});
