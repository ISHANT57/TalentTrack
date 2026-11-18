import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

// Task 4 (M1) — tests for the candidate-tags feature (Task 3).
//
// Contract (docs/MILESTONE-1-BRIEF.md, Task 3):
//   POST   /api/candidates/{id}/tags       body {"tag":"python"} -> {"tag":"python"}
//   GET    /api/candidates/{id}/tags                             -> {"tags":["python", ...]}
//   DELETE /api/candidates/{id}/tags/{tag}                       removes the tag
//
// A tag is at most 30 characters. Tags belong to the candidate's company, and a
// recruiter only sees their own company's candidates. Errors use the shared
// {"error":{"code","message"}} shape.
//
// The brief leaves two status codes to the team ("decide as a team"):
//   - the success code for POST (the rest of the API uses 201 for creates)
//   - the success code for DELETE (e.g. 204 no-body, or 200)
// They are pinned here as single constants so the team can align them with the
// final endpoint in one place without rewriting every assertion.
const CREATE_STATUS = 201;
const DELETE_STATUS = 204;

describe("candidate tags", () => {
  let token: string;
  let acmeToken: string;
  let candidateId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);

    // A fresh candidate so the tests never depend on seed order or on tags a
    // previous run may have left behind.
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: "Tag Target", email: `tag.target.${randomUUID()}@example.test` });
    expect(created.status).toBe(201);
    candidateId = created.body.id as string;
  });

  it("adds a tag and echoes it back", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(response.status).toBe(CREATE_STATUS);
    expect(response.body.tag).toBe("python");
  });

  it("lists the tags of a candidate after adding two", async () => {
    await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "referral" });

    const response = await request(CORE_URL)
      .get(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.tags)).toBe(true);
    expect(response.body.tags).toContain("python");
    expect(response.body.tags).toContain("referral");
  });

  it("removes a tag so a later list no longer contains it", async () => {
    await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "remove-me" });

    const removal = await request(CORE_URL)
      .delete(`/api/candidates/${candidateId}/tags/remove-me`)
      .set(authHeader(token));
    expect(removal.status).toBe(DELETE_STATUS);

    const after = await request(CORE_URL)
      .get(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token));
    expect(after.status).toBe(200);
    expect(after.body.tags).not.toContain("remove-me");
  });

  it("accepts a tag of exactly 30 characters", async () => {
    const tag = "a".repeat(30);
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag });
    expect(response.status).toBe(CREATE_STATUS);
    expect(response.body.tag).toBe(tag);
  });

  it("rejects a tag of 31 characters", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "b".repeat(31) });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects a missing tag", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects an empty tag", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects a non-string tag", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: 123 });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("adding the same tag twice does not error and lists it once", async () => {
    const first = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "duplicate" });
    expect(first.status).toBe(CREATE_STATUS);

    const second = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token))
      .send({ tag: "duplicate" });
    expect(second.status).toBe(CREATE_STATUS);

    const list = await request(CORE_URL)
      .get(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(token));
    expect(list.status).toBe(200);
    const occurrences = (list.body.tags as string[]).filter((t) => t === "duplicate");
    expect(occurrences).toHaveLength(1);
  });

  it("hides a Northwind candidate from an Acme admin on POST, GET and DELETE", async () => {
    // candidateId belongs to Northwind. To Acme it must look like it does not
    // exist — a 404, never another company's data.
    const post = await request(CORE_URL)
      .post(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(acmeToken))
      .send({ tag: "python" });
    expect(post.status).toBe(404);
    expect(post.body.error.code).toBe("NOT_FOUND");

    const get = await request(CORE_URL)
      .get(`/api/candidates/${candidateId}/tags`)
      .set(authHeader(acmeToken));
    expect(get.status).toBe(404);
    expect(get.body.error.code).toBe("NOT_FOUND");

    const del = await request(CORE_URL)
      .delete(`/api/candidates/${candidateId}/tags/python`)
      .set(authHeader(acmeToken));
    expect(del.status).toBe(404);
    expect(del.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 for an unknown candidate id", async () => {
    const unknownId = randomUUID();
    const post = await request(CORE_URL)
      .post(`/api/candidates/${unknownId}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(post.status).toBe(404);
    expect(post.body.error.code).toBe("NOT_FOUND");

    const get = await request(CORE_URL)
      .get(`/api/candidates/${unknownId}/tags`)
      .set(authHeader(token));
    expect(get.status).toBe(404);
    expect(get.body.error.code).toBe("NOT_FOUND");
  });

  it("returns a 4xx (not a 5xx) for a malformed candidate id", async () => {
    // A malformed id is a client mistake, so it must be a 4xx, never a 5xx.
    // The endpoint treats it as "candidate does not exist" -> 404 NOT_FOUND.
    const malformedId = "not-a-uuid";

    const post = await request(CORE_URL)
      .post(`/api/candidates/${malformedId}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(post.status).toBe(404);
    expect(post.body.error.code).toBe("NOT_FOUND");

    const get = await request(CORE_URL)
      .get(`/api/candidates/${malformedId}/tags`)
      .set(authHeader(token));
    expect(get.status).toBe(404);
    expect(get.body.error.code).toBe("NOT_FOUND");

    const del = await request(CORE_URL)
      .delete(`/api/candidates/${malformedId}/tags/python`)
      .set(authHeader(token));
    expect(del.status).toBe(404);
    expect(del.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects an unauthenticated request", async () => {
    const response = await request(CORE_URL).get(`/api/candidates/${candidateId}/tags`);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
