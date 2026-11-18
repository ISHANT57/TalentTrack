import { createHash, randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import request from "supertest";
import { hashPassword, verifyPassword } from "../packages/shared/src/hash.js";
import { CORE_URL, queryDb } from "./helpers.js";

describe("password hashing", () => {
  it("hashes with a random salt and verifies the right password only", () => {
    const first = hashPassword("correct horse battery");
    const second = hashPassword("correct horse battery");
    expect(first).toMatch(/^scrypt\$16384\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(first).not.toBe(second);
    expect(verifyPassword("correct horse battery", first)).toBe(true);
    expect(verifyPassword("correct horse batterY", first)).toBe(false);
    expect(verifyPassword("", first)).toBe(false);
  });

  it("still verifies the unsalted MD5 hashes the seed data uses", () => {
    const legacy = createHash("md5").update("password123").digest("hex");
    expect(verifyPassword("password123", legacy)).toBe(true);
    expect(verifyPassword("password124", legacy)).toBe(false);
  });

  it("rejects malformed stored values instead of throwing", () => {
    expect(verifyPassword("x", "scrypt$")).toBe(false);
    expect(verifyPassword("x", "scrypt$16384$zz")).toBe(false);
    expect(verifyPassword("x", "")).toBe(false);
  });

  it("lets a user with a scrypt hash sign in, and not with a wrong password", async () => {
    const email = `scrypt-${randomUUID().slice(0, 8)}@northwind.test`;
    const hash = hashPassword("a-long-new-password");
    queryDb(
      `INSERT INTO users (company_id, email, password_hash, role)
       VALUES ((SELECT company_id FROM users WHERE email = 'admin@northwind.test'), '${email}', '${hash}', 'recruiter')`,
    );
    try {
      const ok = await request(CORE_URL).post("/auth/login").send({ email, password: "a-long-new-password" });
      expect(ok.status).toBe(200);
      expect(typeof ok.body.token).toBe("string");
      const bad = await request(CORE_URL).post("/auth/login").send({ email, password: "password123" });
      expect(bad.status).toBe(401);
    } finally {
      queryDb(`DELETE FROM users WHERE email = '${email}'`);
    }
  });
});
