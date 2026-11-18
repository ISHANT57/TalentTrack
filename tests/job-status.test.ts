import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

interface Job {
  id: string;
  status: string;
}

const UNKNOWN_ID = "00000000-0000-0000-0000-000000000000";

describe("job status", () => {
  let token: string;
  let acmeToken: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
  });

  async function createJob(title: string): Promise<Job> {
    const response = await request(CORE_URL).post("/api/jobs").set(authHeader(token)).send({ title });
    expect(response.status).toBe(201);
    return response.body as Job;
  }

  function patchStatus(id: string, body: unknown, auth = token) {
    return request(CORE_URL).patch(`/api/jobs/${id}`).set(authHeader(auth)).send(body as object);
  }

  async function createClosedJob(title: string): Promise<Job> {
    const job = await createJob(title);
    expect((await patchStatus(job.id, { status: "closed" })).status).toBe(200);
    return job;
  }

  function listPage(query: string) {
    return request(CORE_URL).get(`/api/jobs?${query}`).set(authHeader(token));
  }

  // Jobs are never deleted and the list is oldest first, so a job created by
  // this run can sit past any single page. Read every page instead. The seeded
  // jobs share one created_at, but they are the oldest rows, so that tie never
  // falls across a page boundary of 200.
  async function listAll(status: "open" | "closed"): Promise<Job[]> {
    const jobs: Job[] = [];
    for (let offset = 0; ; offset += 200) {
      const response = await request(CORE_URL)
        .get(`/api/jobs?status=${status}&limit=200&offset=${offset}`)
        .set(authHeader(token));
      expect(response.status).toBe(200);
      jobs.push(...(response.body as Job[]));
      if (response.body.length < 200) return jobs;
    }
  }

  it("starts a new job as open", async () => {
    const job = await createJob("Status: new job");
    expect(job.status).toBe("open");
  });

  it("closes a job and opens it again", async () => {
    const job = await createJob("Status: close and reopen");

    const closed = await patchStatus(job.id, { status: "closed" });
    expect(closed.status).toBe(200);
    expect(closed.body.id).toBe(job.id);
    expect(closed.body.status).toBe("closed");

    const reopened = await patchStatus(job.id, { status: "open" });
    expect(reopened.status).toBe(200);
    expect(reopened.body.status).toBe("open");
  });

  it("lists a closed job under ?status=closed and not under ?status=open", async () => {
    const job = await createJob("Status: filter");
    expect((await patchStatus(job.id, { status: "closed" })).status).toBe(200);

    const closedIds = (await listAll("closed")).map((j) => j.id);
    const openIds = (await listAll("open")).map((j) => j.id);
    expect(closedIds).toContain(job.id);
    expect(openIds).not.toContain(job.id);
  });

  it("returns only jobs of the requested status", async () => {
    const closedJob = await createJob("Status: only closed");
    expect((await patchStatus(closedJob.id, { status: "closed" })).status).toBe(200);
    await createJob("Status: only open");

    const open = await listAll("open");
    const closed = await listAll("closed");
    expect(open.length).toBeGreaterThan(0);
    expect(closed.length).toBeGreaterThan(0);
    for (const job of open) expect(job.status).toBe("open");
    for (const job of closed) expect(job.status).toBe("closed");
  });

  it("applies limit together with the status filter", async () => {
    await createClosedJob("Status: limit");

    const response = await listPage("status=closed&limit=1");
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].status).toBe("closed");
  });

  // Paged on closed jobs only: each is created by its own request, so no two
  // share a created_at and the order is the same on every query. The seeded
  // open jobs all share one created_at, so their order between queries is not
  // fixed.
  it("pages through closed jobs with limit and offset", async () => {
    for (let i = 0; i < 3; i += 1) await createClosedJob(`Status: offset ${i}`);

    const firstThree = await listPage("status=closed&limit=3&offset=0");
    expect(firstThree.status).toBe(200);
    expect(firstThree.body).toHaveLength(3);
    for (let offset = 0; offset < 3; offset += 1) {
      const page = await listPage(`status=closed&limit=1&offset=${offset}`);
      expect(page.status).toBe(200);
      expect(page.body.map((j: Job) => j.id), `offset=${offset}`).toEqual([firstThree.body[offset].id]);
    }

    const total = (await listAll("closed")).length;
    const pastTheEnd = await listPage(`status=closed&limit=1&offset=${total}`);
    expect(pastTheEnd.status).toBe(200);
    expect(pastTheEnd.body).toEqual([]);
  });

  it("rejects a status that is missing, unknown or not a string, and leaves the job open", async () => {
    const job = await createJob("Status: bad body");
    for (const body of [{ status: "archived" }, {}, { status: 1 }]) {
      const response = await patchStatus(job.id, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }

    const openIds = (await listAll("open")).map((j) => j.id);
    expect(openIds).toContain(job.id);
  });

  it("rejects an empty, repeated, uppercase or unknown ?status value", async () => {
    for (const query of ["status=foo", "status=", "status=OPEN", "status=open&status=closed"]) {
      const response = await listPage(query);
      expect(response.status, query).toBe(400);
      expect(response.body.error.code, query).toBe("VALIDATION");
    }
  });

  it("returns 404 for an unknown or malformed job id", async () => {
    const unknown = await patchStatus(UNKNOWN_ID, { status: "closed" });
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");

    const malformed = await patchStatus("not-a-uuid", { status: "closed" });
    expect(malformed.status).toBe(404);
    expect(malformed.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404 when another company changes a job, and leaves it unchanged", async () => {
    const job = await createJob("Status: other company");

    const response = await patchStatus(job.id, { status: "closed" }, acmeToken);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");

    const openIds = (await listAll("open")).map((j) => j.id);
    expect(openIds).toContain(job.id);
  });

  it("requires a token", async () => {
    const job = await createJob("Status: no token");
    const response = await request(CORE_URL).patch(`/api/jobs/${job.id}`).send({ status: "closed" });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
