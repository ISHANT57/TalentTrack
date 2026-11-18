import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";

describe("PATCH /api/applications/:id validation", () => {
  let token: string;
  let applicationId: string;
  let originalStage: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
    originalStage = list.body[0].stage as string;
  });

  it("returns 400 VALIDATION for a stage that does not exist", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(token))
      .send({ stage: "not-a-stage" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("returns 400 VALIDATION for an empty stage", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(token))
      .send({ stage: "" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("does not change the stage when it is rejected", async () => {
    await request(CORE_URL)
      .patch(`/api/applications/${applicationId}`)
      .set(authHeader(token))
      .send({ stage: "not-a-stage" });
    const after = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    expect(after.body[0].stage).toBe(originalStage);
  });

  it("returns 404, not 500, for an id that is not a UUID", async () => {
    const response = await request(CORE_URL)
      .patch("/api/applications/not-a-uuid")
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/applications/:id/notes company check", () => {
  let token: string;
  let applicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
  });

  it("returns 404 NOT_FOUND for an unknown application id", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${randomUUID()}/notes`)
      .set(authHeader(token))
      .send({ body: "Note on nothing." });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 NOT_FOUND for an application id that is not a UUID", async () => {
    const response = await request(CORE_URL)
      .post("/api/applications/not-a-uuid/notes")
      .set(authHeader(token))
      .send({ body: "Note on nothing." });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 and writes no note on another company's application", async () => {
    const acmeToken = await login(ACME_ADMIN);
    const marker = `cross-company ${randomUUID()}`;
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(acmeToken))
      .send({ body: marker });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(queryDb(`SELECT count(*) FROM notes WHERE body = '${marker}'`).trim()).toBe("0");
  });

  it("still creates a note on the caller's own application", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Own application note." });
    expect(response.status).toBe(201);
    expect(response.body.application_id).toBe(applicationId);
  });

  it("checks the body before the application, so a bad body is still 400", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });
});
