import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("candidate search and lookup are safe and company-scoped", () => {
  let token: string;
  let acmeToken: string;
  let acmeCandidateId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
    const list = await request(CORE_URL).get("/api/candidates?limit=1").set(authHeader(acmeToken));
    acmeCandidateId = list.body[0].id as string;
  });

  it("treats a quote and SQL text in the search term as plain text", async () => {
    for (const q of ["' OR '1'='1", "'; DROP TABLE candidates; --", "%' OR company_id IS NOT NULL --"]) {
      const response = await request(CORE_URL)
        .get(`/api/candidates/search?q=${encodeURIComponent(q)}`)
        .set(authHeader(token));
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    }
    // The table is still there.
    expect((await request(CORE_URL).get("/api/candidates?limit=1").set(authHeader(token))).status).toBe(200);
  });

  it("matches % and _ literally instead of as wildcards", async () => {
    const marker = randomUUID().slice(0, 8);
    await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: `Pct ${marker}`, email: `pct-${marker}@example.test`, resume_text: `grew revenue 50% in ${marker}` });
    const literal = await request(CORE_URL)
      .get(`/api/candidates/search?q=${encodeURIComponent(`50% in ${marker}`)}`)
      .set(authHeader(token));
    expect(literal.body).toHaveLength(1);
    const wildcard = await request(CORE_URL)
      .get(`/api/candidates/search?q=${encodeURIComponent(`5%${marker}`)}`)
      .set(authHeader(token));
    expect(wildcard.body).toEqual([]);
  });

  it("still finds candidates by name, email and resume", async () => {
    const marker = randomUUID().slice(0, 8);
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: `Findable ${marker}`, email: `find-${marker}@example.test`, resume_text: `kubernetes ${marker}` });
    for (const q of [`Findable ${marker}`, `find-${marker}`, `kubernetes ${marker}`, `FINDABLE ${marker}`]) {
      const response = await request(CORE_URL)
        .get(`/api/candidates/search?q=${encodeURIComponent(q)}`)
        .set(authHeader(token));
      expect((response.body as { id: string }[]).map((c) => c.id)).toContain(created.body.id);
    }
  });

  it("never returns another company's candidates from a search", async () => {
    const acmeList = await request(CORE_URL).get("/api/candidates?limit=1").set(authHeader(acmeToken));
    const acmeName = acmeList.body[0].name as string;
    const own = await request(CORE_URL)
      .get(`/api/candidates/search?q=${encodeURIComponent(acmeName)}`)
      .set(authHeader(token));
    expect((own.body as { id: string }[]).some((c) => c.id === acmeCandidateId)).toBe(false);
  });

  it("returns 404 for another company's candidate, an unknown id and a malformed id", async () => {
    for (const id of [acmeCandidateId, randomUUID(), "not-a-uuid"]) {
      const response = await request(CORE_URL).get(`/api/candidates/${id}`).set(authHeader(token));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
    expect((await request(CORE_URL).get(`/api/candidates/${acmeCandidateId}`).set(authHeader(acmeToken))).status).toBe(200);
  });

  it("keeps resume_text on the candidate detail", async () => {
    const list = await request(CORE_URL).get("/api/candidates?limit=1").set(authHeader(token));
    const response = await request(CORE_URL).get(`/api/candidates/${list.body[0].id}`).set(authHeader(token));
    expect(response.status).toBe(200);
    expect(typeof response.body.resume_text).toBe("string");
  });

  it("does not answer 500 for a negative limit or offset", async () => {
    for (const path of ["/api/candidates?limit=-5", "/api/candidates?offset=-5", "/api/candidates/search?q=a&limit=-1&offset=-1"]) {
      const response = await request(CORE_URL).get(path).set(authHeader(token));
      expect(response.status).toBe(200);
    }
  });
});
