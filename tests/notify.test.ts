import { describe, it, expect } from "vitest";
import request from "supertest";
import { NOTIFY_URL } from "./helpers.js";

describe("notify", () => {
  it("creates a delivery record", async () => {
    const response = await request(NOTIFY_URL)
      .post("/notify")
      .send({ to: "candidate@example.test", template: "stage_change", data: {} });
    expect(response.status).toBe(201);
    expect(typeof response.body.id).toBe("string");
    expect(response.body.recipient).toBe("candidate@example.test");
    expect(response.body.template).toBe("stage_change");
  });

  it("rejects a delivery missing to or template", async () => {
    const response = await request(NOTIFY_URL).post("/notify").send({ to: "candidate@example.test" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("stores the provided data payload", async () => {
    const response = await request(NOTIFY_URL)
      .post("/notify")
      .send({ to: "candidate@example.test", template: "offer_sent", data: { jobTitle: "Engineer" } });
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({ jobTitle: "Engineer" });
  });

  it("returns the most recently created delivery first", async () => {
    const created = await request(NOTIFY_URL)
      .post("/notify")
      .send({ to: "latest@example.test", template: "stage_change", data: {} });
    const list = await request(NOTIFY_URL).get("/deliveries?limit=1");
    expect(list.status).toBe(200);
    expect(list.body.length).toBe(1);
    expect(list.body[0].id).toBe(created.body.id);
  });

  it("respects the limit parameter", async () => {
    const response = await request(NOTIFY_URL).get("/deliveries?limit=2");
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(2);
  });
});
