import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { ACME_ADMIN, CORE_URL, NORTHWIND_ADMIN, authHeader, login } from "./helpers.js";

const INTERVIEWER = { email: "interviewer1@northwind.test", password: "password123" };
const RECRUITER = { email: "recruiter1@northwind.test", password: "password123" };

describe("roles and permissions", () => {
  let admin: string;
  let recruiter: string;
  let interviewer: string;
  let jobId: string;
  let applicationId: string;
  let candidateId: string;

  beforeAll(async () => {
    [admin, recruiter, interviewer] = await Promise.all([login(NORTHWIND_ADMIN), login(RECRUITER), login(INTERVIEWER)]);
    const applications = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(admin));
    applicationId = applications.body[0].id;
    jobId = applications.body[0].job_id;
    candidateId = applications.body[0].candidate_id;
  });

  it("lets an interviewer read jobs, candidates and applications", async () => {
    for (const path of ["/api/jobs", "/api/candidates", "/api/applications", `/api/jobs/${jobId}`]) {
      const response = await request(CORE_URL).get(path).set(authHeader(interviewer));
      expect(response.status, path).toBe(200);
    }
  });

  it("refuses every hiring-data change from an interviewer with 403 FORBIDDEN", async () => {
    const attempts = [
      request(CORE_URL).post("/api/jobs").send({ title: "Not allowed" }),
      request(CORE_URL).patch(`/api/jobs/${jobId}`).send({ status: "closed" }),
      request(CORE_URL).post("/api/candidates").send({ name: "No", email: "no@example.test" }),
      request(CORE_URL).post(`/api/candidates/${candidateId}/tags`).send({ tag: "nope" }),
      request(CORE_URL).delete(`/api/candidates/${candidateId}/tags/nope`),
      request(CORE_URL).patch(`/api/applications/${applicationId}`).send({ stage: "offer" }),
      request(CORE_URL).post(`/api/applications/${applicationId}/interviews`).send({ slot_id: randomUUID() }),
    ];
    for (const attempt of attempts) {
      const response = await attempt.set(authHeader(interviewer));
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("lets an interviewer write notes", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(interviewer))
      .send({ body: "Interview feedback from an interviewer." });
    expect(response.status).toBe(201);
  });

  it("lets a recruiter create a job", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(recruiter))
      .send({ title: `Recruiter job ${randomUUID().slice(0, 8)}` });
    expect(response.status).toBe(201);
  });

  it("shows the audit log to admins only", async () => {
    for (const token of [recruiter, interviewer]) {
      const response = await request(CORE_URL).get("/api/audit").set(authHeader(token));
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
    const response = await request(CORE_URL).get("/api/audit?limit=5").set(authHeader(admin));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });
});

describe("audit log", () => {
  let admin: string;
  let recruiter: string;

  beforeAll(async () => {
    [admin, recruiter] = await Promise.all([login(NORTHWIND_ADMIN), login(RECRUITER)]);
  });

  it("records who created a job", async () => {
    const title = `Audited job ${randomUUID().slice(0, 8)}`;
    const created = await request(CORE_URL).post("/api/jobs").set(authHeader(recruiter)).send({ title });
    expect(created.status).toBe(201);

    const log = await request(CORE_URL)
      .get(`/api/audit?entity_type=job&entity_id=${created.body.id}`)
      .set(authHeader(admin));
    expect(log.status).toBe(200);
    expect(log.body).toHaveLength(1);
    expect(log.body[0]).toMatchObject({
      action: "job.create",
      entity_type: "job",
      entity_id: created.body.id,
      actor_email: RECRUITER.email,
      details: { title },
    });
  });

  it("records a stage change with the stage it moved from and to", async () => {
    const job = await request(CORE_URL).post("/api/jobs").set(authHeader(admin)).send({ title: "Stage audit job" });
    const candidate = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(admin))
      .send({ name: "Stage Audit", email: `stage-${randomUUID().slice(0, 8)}@example.test` });
    // Public apply is the one way to create an application; a unique address keeps it clear of the rate limit.
    const applied = await request(CORE_URL)
      .post("/public/apply")
      .set("X-Forwarded-For", `198.51.100.${Math.floor(Math.random() * 250) + 1}`)
      .send({ job_id: job.body.id, name: candidate.body.name, email: candidate.body.email });
    expect(applied.status).toBe(201);

    const moved = await request(CORE_URL)
      .patch(`/api/applications/${applied.body.id}`)
      .set(authHeader(recruiter))
      .send({ stage: "screening" });
    expect(moved.status).toBe(200);
    expect(moved.body).not.toHaveProperty("previous_stage");

    const log = await request(CORE_URL)
      .get(`/api/audit?entity_type=application&entity_id=${applied.body.id}`)
      .set(authHeader(admin));
    const actions = (log.body as { action: string; details: unknown }[]).map((entry) => entry.action);
    expect(actions).toEqual(["application.stage_change", "application.public_apply"]);
    expect(log.body[0].details).toEqual({ from: "applied", to: "screening" });
  });

  it("keeps each company's audit log to itself", async () => {
    const created = await request(CORE_URL).post("/api/jobs").set(authHeader(admin)).send({ title: "Private audit" });
    const acmeAdmin = await login(ACME_ADMIN);
    const response = await request(CORE_URL)
      .get(`/api/audit?entity_id=${created.body.id}`)
      .set(authHeader(acmeAdmin));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("rejects a malformed entity_id with 400 VALIDATION", async () => {
    const response = await request(CORE_URL).get("/api/audit?entity_id=nope").set(authHeader(admin));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });
});
