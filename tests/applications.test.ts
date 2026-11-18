import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";

describe("applications", () => {
  let token: string;
  let sampleApplicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    sampleApplicationId = list.body[0].id as string;
  });

  it("lists applications for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/applications").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/applications?limit=4").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(4);
  });

  it("filters by stage", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=20")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("filters by stage and limit together", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=3")
      .set(authHeader(token));
    expect(response.body.length).toBeLessThanOrEqual(3);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("updates the stage of an application", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(200);
    expect(response.body.stage).toBe("screening");
  });

  it("rejects a stage transition without a stage", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("returns not found for an unknown application id", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${randomUUID()}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(404);
  });

  it("includes an interviews array on each application with include=interviews", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?include=interviews&limit=5")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { interviews: unknown }[]) {
      expect(Array.isArray(application.interviews)).toBe(true);
    }
  });

  it("includes the candidate name and job title on each application", async () => {
    const response = await request(CORE_URL).get("/api/applications?limit=10").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as Record<string, unknown>[]) {
      expect(typeof application.candidate_name).toBe("string");
      expect((application.candidate_name as string).length).toBeGreaterThan(0);
      expect(typeof application.job_title).toBe("string");
      expect((application.job_title as string).length).toBeGreaterThan(0);
      // The existing fields are still there.
      for (const field of ["id", "candidate_id", "job_id", "stage", "created_at", "updated_at"]) {
        expect(application).toHaveProperty(field);
      }
    }
  });

  it("filters by job_id", async () => {
    const all = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    const jobId = (all.body as { job_id: string }[])[0].job_id;
    // The unfiltered list is capped at 200, so count this job's applications in the database.
    const inDb = Number(queryDb(`SELECT count(*) FROM applications WHERE job_id = '${jobId}'`));

    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&limit=200`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBe(Math.min(inDb, 200));
    for (const application of response.body as { job_id: string }[]) {
      expect(application.job_id).toBe(jobId);
    }
  });

  it("combines job_id with stage and limit", async () => {
    const all = await request(CORE_URL).get("/api/applications?limit=200").set(authHeader(token));
    const jobId = (all.body as { job_id: string }[])[0].job_id;
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&stage=applied&limit=2`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(2);
    for (const application of response.body as { job_id: string; stage: string }[]) {
      expect(application.job_id).toBe(jobId);
      expect(application.stage).toBe("applied");
    }
  });

  it("returns an empty list for a job_id that does not exist", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${randomUUID()}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("returns 400 VALIDATION for a job_id that is not a UUID", async () => {
    const response = await request(CORE_URL).get("/api/applications?job_id=not-a-uuid").set(authHeader(token));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("does not return another company's applications when filtering by job_id", async () => {
    const own = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    const northwindJobId = own.body[0].job_id as string;
    const acmeToken = await login(ACME_ADMIN);
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${northwindJobId}`)
      .set(authHeader(acmeToken));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("keeps the include=interviews array alongside the candidate and job fields", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?include=interviews&limit=5")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    for (const application of response.body as { interviews: unknown; candidate_name: unknown; job_title: unknown }[]) {
      expect(Array.isArray(application.interviews)).toBe(true);
      expect(typeof application.candidate_name).toBe("string");
      expect(typeof application.job_title).toBe("string");
    }
  });

  it("treats a negative limit or offset as a valid request, not a server error", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?limit=-5&offset=-3")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("include=interviews at limit=200 takes about as long as the plain list", async () => {
    const fastest = async (path: string): Promise<number> => {
      // Warm-up call first, so Next.js dev-mode compile time is not counted.
      await request(CORE_URL).get(path).set(authHeader(token));
      let best = Infinity;
      for (let i = 0; i < 3; i += 1) {
        const start = performance.now();
        const response = await request(CORE_URL).get(path).set(authHeader(token));
        expect(response.status).toBe(200);
        best = Math.min(best, performance.now() - start);
      }
      return best;
    };

    const plain = await fastest("/api/applications?limit=200");
    const withInterviews = await fastest("/api/applications?include=interviews&limit=200");
    expect(withInterviews).toBeLessThan(plain * 3 + 100);
  }, 60_000);
});
