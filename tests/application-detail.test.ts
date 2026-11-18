import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("GET /api/applications/:id", () => {
  let token: string;
  let applicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
  });

  it("returns the application with its candidate and job", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications/${applicationId}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: applicationId,
      candidate_id: expect.any(String),
      candidate_name: expect.any(String),
      candidate_email: expect.any(String),
      job_id: expect.any(String),
      job_title: expect.any(String),
      job_status: expect.stringMatching(/^(open|closed)$/),
      stage: expect.any(String),
      created_at: expect.any(String),
      updated_at: expect.any(String),
    });
  });

  it("returns the same candidate and job as the other endpoints", async () => {
    const detail = await request(CORE_URL).get(`/api/applications/${applicationId}`).set(authHeader(token));
    const candidate = await request(CORE_URL)
      .get(`/api/candidates/${detail.body.candidate_id}`)
      .set(authHeader(token));
    const jobs = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
    const job = (jobs.body as { id: string; title: string }[]).find((j) => j.id === detail.body.job_id);
    expect(detail.body.candidate_name).toBe(candidate.body.name);
    expect(job).toBeDefined();
    expect(detail.body.job_title).toBe(job?.title);
  });

  it("returns 404 for an unknown application id", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications/${randomUUID()}`)
      .set(authHeader(token));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404, not 500, for an id that is not a UUID", async () => {
    const response = await request(CORE_URL).get("/api/applications/not-a-uuid").set(authHeader(token));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 for another company's application", async () => {
    const acmeToken = await login(ACME_ADMIN);
    const response = await request(CORE_URL)
      .get(`/api/applications/${applicationId}`)
      .set(authHeader(acmeToken));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 401 without a token", async () => {
    const response = await request(CORE_URL).get(`/api/applications/${applicationId}`);
    expect(response.status).toBe(401);
  });
});
