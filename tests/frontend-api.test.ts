import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"];

// Creates an open job in the caller's company and one application on it through the public form.
async function createJobWithApplication(token: string, title: string) {
  const job = await request(CORE_URL)
    .post("/api/jobs")
    .set(authHeader(token))
    .send({ title, description: "Test job", headcount: 2 });
  expect(job.status).toBe(201);
  const apply = await request(CORE_URL)
    .post("/public/apply")
    .send({ job_id: job.body.id, name: `Candidate ${title}`, email: `${randomUUID()}@example.test` });
  expect(apply.status).toBe(201);
  return { jobId: job.body.id as string, applicationId: apply.body.id as string };
}

function slotTimes(offsetHours: number): { starts_at: string; ends_at: string } {
  const start = new Date(Date.now() + offsetHours * 3_600_000);
  return { starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 3_600_000).toISOString() };
}

describe("GET /api/me", () => {
  it("returns the signed-in user and company", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const response = await request(CORE_URL).get("/api/me").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.email).toBe(NORTHWIND_ADMIN.email);
    expect(response.body.role).toBe("admin");
    expect(typeof response.body.company_name).toBe("string");
  });

  it("returns 401 without a token", async () => {
    expect((await request(CORE_URL).get("/api/me")).status).toBe(401);
  });
});

describe("GET /api/stats", () => {
  it("returns counts that agree with the lists", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const response = await request(CORE_URL).get("/api/stats").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Object.keys(response.body.stages)).toEqual(STAGES);
    const total = Object.values(response.body.stages as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(response.body.applications).toBe(total);
    expect(response.body.open_jobs).toBeGreaterThan(0);
    expect(typeof response.body.slots).toBe("number");
    expect(typeof response.body.interviews).toBe("number");
    expect(Array.isArray(response.body.upcoming_interviews)).toBe(true);
    expect(Array.isArray(response.body.recent_applications)).toBe(true);
  });

  it("is scoped to the company", async () => {
    for (const admin of [NORTHWIND_ADMIN, ACME_ADMIN]) {
      const response = await request(CORE_URL).get("/api/stats").set(authHeader(await login(admin)));
      expect(response.status).toBe(200);
      const expected = queryDb(
        `SELECT count(*) FROM candidates WHERE company_id = (SELECT company_id FROM users WHERE email = '${admin.email}')`,
      );
      expect(String(response.body.candidates)).toBe(expected);
    }
  });
});

describe("GET /api/jobs/:id", () => {
  let token: string;
  let jobId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/jobs?limit=1").set(authHeader(token));
    jobId = list.body[0].id as string;
  });

  it("returns the job with a count for every stage", async () => {
    const response = await request(CORE_URL).get(`/api/jobs/${jobId}`).set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(jobId);
    expect(Object.keys(response.body.stage_counts)).toEqual(STAGES);
    const total = Object.values(response.body.stage_counts as Record<string, number>).reduce((a, b) => a + b, 0);
    expect(response.body.application_count).toBe(total);
  });

  it("returns 404 for an unknown, malformed or other company's job", async () => {
    for (const id of [randomUUID(), "not-a-uuid"]) {
      const response = await request(CORE_URL).get(`/api/jobs/${id}`).set(authHeader(token));
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
    }
    const acme = await request(CORE_URL).get(`/api/jobs/${jobId}`).set(authHeader(await login(ACME_ADMIN)));
    expect(acme.status).toBe(404);
  });
});

describe("?order=desc on the jobs and candidates lists", () => {
  it("puts the newest job first and keeps oldest first by default", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const { jobId } = await createJobWithApplication(token, `Newest ${randomUUID()}`);
    const newest = await request(CORE_URL).get("/api/jobs?order=desc&limit=1").set(authHeader(token));
    expect(newest.body[0].id).toBe(jobId);
    const oldest = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
    expect((oldest.body as { id: string }[]).at(-1)?.id).toBe(jobId);
  });

  it("puts the newest candidate first", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: `Newest ${randomUUID()}`, email: `${randomUUID()}@example.test` });
    const list = await request(CORE_URL).get("/api/candidates?order=desc&limit=1").set(authHeader(token));
    expect(list.body[0].id).toBe(created.body.id);
  });

  it("searches job titles with ?q=, as plain text", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const marker = randomUUID().slice(0, 8);
    const { jobId } = await createJobWithApplication(token, `Searchable ${marker} 100%`);
    const byTitle = await request(CORE_URL).get(`/api/jobs?q=${marker}`).set(authHeader(token));
    expect((byTitle.body as { id: string }[]).map((job) => job.id)).toEqual([jobId]);
    const literal = await request(CORE_URL)
      .get(`/api/jobs?q=${encodeURIComponent(`${marker} 100%`)}`)
      .set(authHeader(token));
    expect(literal.body).toHaveLength(1);
    const wildcard = await request(CORE_URL).get(`/api/jobs?q=${encodeURIComponent(`${marker}%0%`)}`).set(authHeader(token));
    expect(wildcard.body).toEqual([]);
    for (const q of ["' OR '1'='1", "'; DROP TABLE jobs; --"]) {
      const response = await request(CORE_URL).get(`/api/jobs?q=${encodeURIComponent(q)}`).set(authHeader(token));
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    }
    const acme = await request(CORE_URL).get(`/api/jobs?q=${marker}`).set(authHeader(await login(ACME_ADMIN)));
    expect(acme.body).toEqual([]);
  });

  it("does not answer 500 for a negative jobs limit or offset", async () => {
    const token = await login(NORTHWIND_ADMIN);
    for (const path of ["/api/jobs?limit=-3", "/api/jobs?offset=-3"]) {
      expect((await request(CORE_URL).get(path).set(authHeader(token))).status).toBe(200);
    }
  });
});

describe("applications ?candidate_id=", () => {
  it("returns only that candidate's applications", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    const candidateId = list.body[0].candidate_id as string;
    const response = await request(CORE_URL)
      .get(`/api/applications?candidate_id=${candidateId}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { candidate_id: string; candidate_email: string }[]) {
      expect(application.candidate_id).toBe(candidateId);
      expect(typeof application.candidate_email).toBe("string");
    }
  });

  it("returns 400 for a candidate_id that is not a UUID", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const response = await request(CORE_URL).get("/api/applications?candidate_id=nope").set(authHeader(token));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });
});

describe("interview slots and booking", () => {
  let token: string;
  let acmeToken: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
  });

  it("creates and lists slots for a job, with the booked count", async () => {
    const { jobId } = await createJobWithApplication(token, `Slots ${randomUUID()}`);
    const created = await request(CORE_URL)
      .post(`/api/jobs/${jobId}/slots`)
      .set(authHeader(token))
      .send({ ...slotTimes(48), capacity: 2 });
    expect(created.status).toBe(201);
    expect(created.body.capacity).toBe(2);
    expect(created.body.booked).toBe(0);

    const list = await request(CORE_URL).get(`/api/jobs/${jobId}/slots`).set(authHeader(token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id: created.body.id, booked: 0, interviewer_email: NORTHWIND_ADMIN.email });
  });

  it("rejects a bad slot with 400 and another company's job with 404", async () => {
    const { jobId } = await createJobWithApplication(token, `Bad slots ${randomUUID()}`);
    const times = slotTimes(24);
    const cases: Record<string, unknown>[] = [
      {},
      { starts_at: "nonsense", ends_at: times.ends_at },
      { starts_at: times.ends_at, ends_at: times.starts_at },
      { ...times, capacity: 0 },
      { ...times, capacity: 1.5 },
    ];
    for (const body of cases) {
      const response = await request(CORE_URL).post(`/api/jobs/${jobId}/slots`).set(authHeader(token)).send(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
    const foreign = await request(CORE_URL).post(`/api/jobs/${jobId}/slots`).set(authHeader(acmeToken)).send(times);
    expect(foreign.status).toBe(404);
    expect((await request(CORE_URL).get(`/api/jobs/${jobId}/slots`).set(authHeader(acmeToken))).status).toBe(404);
    expect((await request(CORE_URL).get("/api/jobs/not-a-uuid/slots").set(authHeader(token))).status).toBe(404);
  });

  it("books an application into a slot, lists the interview and sends a confirmation", async () => {
    const { jobId, applicationId } = await createJobWithApplication(token, `Booking ${randomUUID()}`);
    const slot = await request(CORE_URL)
      .post(`/api/jobs/${jobId}/slots`)
      .set(authHeader(token))
      .send(slotTimes(72));
    const before = Number(queryDb("SELECT count(*) FROM notify_deliveries WHERE template = 'interview_confirmation'"));

    const booked = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/interviews`)
      .set(authHeader(token))
      .send({ slot_id: slot.body.id });
    expect(booked.status).toBe(201);
    expect(booked.body).toMatchObject({ application_id: applicationId, slot_id: slot.body.id });

    const list = await request(CORE_URL).get(`/api/applications/${applicationId}/interviews`).set(authHeader(token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].interviewer_email).toBe(NORTHWIND_ADMIN.email);

    const slots = await request(CORE_URL).get(`/api/jobs/${jobId}/slots`).set(authHeader(token));
    expect(slots.body[0].booked).toBe(1);
    const after = Number(queryDb("SELECT count(*) FROM notify_deliveries WHERE template = 'interview_confirmation'"));
    expect(after).toBe(before + 1);
  });

  it("answers 409 for a full slot and for booking the same slot twice", async () => {
    const first = await createJobWithApplication(token, `Full ${randomUUID()}`);
    const secondApply = await request(CORE_URL)
      .post("/public/apply")
      .send({ job_id: first.jobId, name: "Second", email: `${randomUUID()}@example.test` });
    const slot = await request(CORE_URL)
      .post(`/api/jobs/${first.jobId}/slots`)
      .set(authHeader(token))
      .send(slotTimes(96));
    const book = (applicationId: string) =>
      request(CORE_URL)
        .post(`/api/applications/${applicationId}/interviews`)
        .set(authHeader(token))
        .send({ slot_id: slot.body.id });

    expect((await book(first.applicationId)).status).toBe(201);
    const twice = await book(first.applicationId);
    expect(twice.status).toBe(409);
    expect(twice.body.error.code).toBe("CONFLICT");
    const full = await book(secondApply.body.id);
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("CONFLICT");
  });

  it("never books across companies or across jobs", async () => {
    const one = await createJobWithApplication(token, `Cross A ${randomUUID()}`);
    const two = await createJobWithApplication(token, `Cross B ${randomUUID()}`);
    const slotOfTwo = await request(CORE_URL)
      .post(`/api/jobs/${two.jobId}/slots`)
      .set(authHeader(token))
      .send(slotTimes(120));

    // A slot of a different job is not bookable for this application.
    const otherJob = await request(CORE_URL)
      .post(`/api/applications/${one.applicationId}/interviews`)
      .set(authHeader(token))
      .send({ slot_id: slotOfTwo.body.id });
    expect(otherJob.status).toBe(404);

    // Another company cannot see or book the application at all.
    const foreign = await request(CORE_URL)
      .post(`/api/applications/${two.applicationId}/interviews`)
      .set(authHeader(acmeToken))
      .send({ slot_id: slotOfTwo.body.id });
    expect(foreign.status).toBe(404);
    expect(
      (await request(CORE_URL).get(`/api/applications/${two.applicationId}/interviews`).set(authHeader(acmeToken)))
        .status,
    ).toBe(404);
    expect(queryDb(`SELECT count(*) FROM interviews WHERE application_id = '${two.applicationId}'`)).toBe("0");
  });

  it("validates the booking body", async () => {
    const { applicationId } = await createJobWithApplication(token, `Body ${randomUUID()}`);
    const missing = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/interviews`)
      .set(authHeader(token))
      .send({});
    expect(missing.status).toBe(400);
    const unknown = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/interviews`)
      .set(authHeader(token))
      .send({ slot_id: randomUUID() });
    expect(unknown.status).toBe(404);
    const malformed = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/interviews`)
      .set(authHeader(token))
      .send({ slot_id: "nope" });
    expect(malformed.status).toBe(404);
  });
});

describe("public careers", () => {
  it("lists open jobs with the company name and no token", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const { jobId } = await createJobWithApplication(token, `Public ${randomUUID()}`);
    const list = await request(CORE_URL).get("/public/jobs?limit=200");
    expect(list.status).toBe(200);
    expect(list.body.length).toBeGreaterThan(0);
    for (const job of list.body as { company_name: string }[]) {
      expect(typeof job.company_name).toBe("string");
    }
    const detail = await request(CORE_URL).get(`/public/jobs/${jobId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.id).toBe(jobId);
  });

  it("hides closed and unknown jobs", async () => {
    const token = await login(NORTHWIND_ADMIN);
    const { jobId } = await createJobWithApplication(token, `Closed ${randomUUID()}`);
    await request(CORE_URL).patch(`/api/jobs/${jobId}`).set(authHeader(token)).send({ status: "closed" });
    expect((await request(CORE_URL).get(`/public/jobs/${jobId}`)).status).toBe(404);
    expect((await request(CORE_URL).get(`/public/jobs/${randomUUID()}`)).status).toBe(404);
    expect((await request(CORE_URL).get("/public/jobs/not-a-uuid")).status).toBe(404);
    const list = await request(CORE_URL).get("/public/jobs?limit=200");
    expect((list.body as { id: string }[]).some((job) => job.id === jobId)).toBe(false);
  });
});
