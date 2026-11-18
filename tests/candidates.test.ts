import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, login, authHeader } from "./helpers.js";

describe("candidates", () => {
  let token: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
  });

  it("lists candidates for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/candidates").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/candidates?limit=5").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(5);
  });

  it("respects the offset parameter", async () => {
    const response = await request(CORE_URL).get("/api/candidates?limit=3&offset=2").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBe(3);
  });

  it("creates a candidate", async () => {
    const response = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: "Test Candidate", email: "test.candidate@example.test" });
    expect(response.status).toBe(201);
    expect(response.body.name).toBe("Test Candidate");
    expect(response.body.email).toBe("test.candidate@example.test");
  });

  it("rejects a candidate without name or email", async () => {
    const response = await request(CORE_URL).post("/api/candidates").set(authHeader(token)).send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("fetches a created candidate by id", async () => {
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: "Fetch Me", email: "fetch.me@example.test" });
    const fetched = await request(CORE_URL).get(`/api/candidates/${created.body.id}`).set(authHeader(token));
    expect(fetched.status).toBe(200);
    expect(fetched.body.email).toBe("fetch.me@example.test");
  });
});
