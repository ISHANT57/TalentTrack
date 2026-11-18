import { describe, it, expect } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN } from "./helpers.js";

describe("auth", () => {
  it("logs in with valid Northwind admin credentials", async () => {
    const response = await request(CORE_URL).post("/auth/login").send(NORTHWIND_ADMIN);
    expect(response.status).toBe(200);
    expect(typeof response.body.token).toBe("string");
  });

  it("logs in with valid Acme admin credentials", async () => {
    const response = await request(CORE_URL).post("/auth/login").send(ACME_ADMIN);
    expect(response.status).toBe(200);
    expect(typeof response.body.token).toBe("string");
  });

  it("rejects a login with the wrong password", async () => {
    const response = await request(CORE_URL)
      .post("/auth/login")
      .send({ email: NORTHWIND_ADMIN.email, password: "not-the-password" });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects a login for an unknown email", async () => {
    const response = await request(CORE_URL)
      .post("/auth/login")
      .send({ email: "nobody@northwind.test", password: "password123" });
    expect(response.status).toBe(401);
  });

  it("rejects a login missing required fields", async () => {
    const response = await request(CORE_URL).post("/auth/login").send({ email: NORTHWIND_ADMIN.email });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects an unauthenticated request to a protected route", async () => {
    const response = await request(CORE_URL).get("/api/jobs");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
