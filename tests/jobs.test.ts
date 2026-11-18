import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, login, authHeader } from "./helpers.js";

describe("jobs", () => {
  let token: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
  });

  it("lists jobs for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/jobs").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/jobs?limit=3").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(3);
  });

  it("creates a job with default status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Platform Engineer" });
    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Platform Engineer");
    expect(response.body.status).toBe("open");
    expect(response.body.headcount).toBe(1);
  });

  it("creates a job with explicit status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Staff Engineer", status: "closed", headcount: 3 });
    expect(response.status).toBe(201);
    expect(response.body.status).toBe("closed");
    expect(response.body.headcount).toBe(3);
  });

  it("rejects a job without a title", async () => {
    const response = await request(CORE_URL).post("/api/jobs").set(authHeader(token)).send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("shows a created job in a subsequent list", async () => {
    const created = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Site Reliability Engineer" });
    const list = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
    const ids = (list.body as { id: string }[]).map((job) => job.id);
    expect(ids).toContain(created.body.id);
  });
});
