import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { SCHEDULING_URL, queryDb } from "./helpers.js";

describe("scheduling", () => {
  let jobIdWithSlots: string;
  let applicationWithInterview: string;
  let applicationWithoutInterview: string;

  beforeAll(() => {
    jobIdWithSlots = queryDb("SELECT job_id FROM interview_slots LIMIT 1");
    applicationWithInterview = queryDb("SELECT application_id FROM interviews LIMIT 1");
    applicationWithoutInterview = queryDb(
      "SELECT id FROM applications WHERE id NOT IN (SELECT application_id FROM interviews) LIMIT 1",
    );
  });

  it("lists slots for a job that has them", async () => {
    const response = await request(SCHEDULING_URL).get(`/slots?job_id=${jobIdWithSlots}`);
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const slot of response.body as { job_id: string; capacity: number }[]) {
      expect(slot.job_id).toBe(jobIdWithSlots);
      expect(slot.capacity).toBeGreaterThan(0);
    }
  });

  it("returns an empty list of slots for a job with none", async () => {
    const response = await request(SCHEDULING_URL).get(`/slots?job_id=${randomUUID()}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("lists interviews for an application that has one", async () => {
    const response = await request(SCHEDULING_URL).get(`/interviews?application_id=${applicationWithInterview}`);
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
  });

  it("returns an empty list of interviews for an application with none", async () => {
    const response = await request(SCHEDULING_URL).get(
      `/interviews?application_id=${applicationWithoutInterview}`,
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
