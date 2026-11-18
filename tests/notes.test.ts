import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";

describe("notes", () => {
  let token: string;
  let applicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
  });

  it("creates a note on an application", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Strong candidate, move to next round." });
    expect(response.status).toBe(201);
    expect(response.body.application_id).toBe(applicationId);
    expect(response.body.body).toBe("Strong candidate, move to next round.");
  });

  it("rejects a note without a body", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("allows creating more than one note on the same application", async () => {
    const first = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "First note." });
    const second = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Second note." });
    expect(first.body.id).not.toBe(second.body.id);
  });

  describe("listing notes", () => {
    const post = (text: string) =>
      request(CORE_URL).post(`/api/applications/${applicationId}/notes`).set(authHeader(token)).send({ body: text });

    it("lists notes newest first with the author's email", async () => {
      const older = await post("List test: older note.");
      const newer = await post("List test: newer note.");
      expect(older.status).toBe(201);
      expect(newer.status).toBe(201);

      const response = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes`)
        .set(authHeader(token));
      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      const ids = (response.body as { id: string }[]).map((note) => note.id);
      expect(ids.indexOf(newer.body.id as string)).toBe(0);
      expect(ids.indexOf(older.body.id as string)).toBe(1);

      const note = response.body[0] as Record<string, unknown>;
      for (const field of ["id", "application_id", "author_id", "author_email", "body", "created_at"]) {
        expect(note).toHaveProperty(field);
      }
      expect(note.application_id).toBe(applicationId);
      expect(note.author_email).toBe(NORTHWIND_ADMIN.email);

      const times = (response.body as { created_at: string }[]).map((n) => Date.parse(n.created_at));
      for (let i = 1; i < times.length; i += 1) {
        expect(times[i - 1]).toBeGreaterThanOrEqual(times[i]);
      }
    });

    it("paginates with limit and offset", async () => {
      await post("Page test: one.");
      await post("Page test: two.");
      const all = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes?limit=200`)
        .set(authHeader(token));
      expect(all.body.length).toBeGreaterThanOrEqual(2);

      const firstPage = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes?limit=1`)
        .set(authHeader(token));
      const secondPage = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes?limit=1&offset=1`)
        .set(authHeader(token));
      expect(firstPage.body.length).toBe(1);
      expect(secondPage.body.length).toBe(1);
      expect(firstPage.body[0].id).toBe(all.body[0].id);
      expect(secondPage.body[0].id).toBe(all.body[1].id);
    });

    it("returns an empty list for an application with no notes", async () => {
      const id = queryDb(
        `SELECT a.id FROM applications a WHERE a.company_id = (SELECT company_id FROM users WHERE email = '${NORTHWIND_ADMIN.email}') ` +
          "AND NOT EXISTS (SELECT 1 FROM notes n WHERE n.application_id = a.id) LIMIT 1",
      );
      expect(id.length).toBeGreaterThan(0);
      const response = await request(CORE_URL).get(`/api/applications/${id}/notes`).set(authHeader(token));
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it("treats a negative limit or offset as a valid request, not a server error", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes?limit=-1&offset=-1`)
        .set(authHeader(token));
      expect(response.status).toBe(200);
    });

    it("returns 404 NOT_FOUND for an unknown application id", async () => {
      const response = await request(CORE_URL)
        .get(`/api/applications/${randomUUID()}/notes`)
        .set(authHeader(token));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("returns 404 NOT_FOUND for an application id that is not a UUID", async () => {
      const response = await request(CORE_URL).get("/api/applications/not-a-uuid/notes").set(authHeader(token));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("returns 404 NOT_FOUND for another company's application", async () => {
      const acmeToken = await login(ACME_ADMIN);
      const response = await request(CORE_URL)
        .get(`/api/applications/${applicationId}/notes`)
        .set(authHeader(acmeToken));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    });

    it("requires a token", async () => {
      const response = await request(CORE_URL).get(`/api/applications/${applicationId}/notes`);
      expect(response.status).toBe(401);
    });
  });
});
