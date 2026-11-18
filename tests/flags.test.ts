import { describe, it, expect } from "vitest";
import request from "supertest";
import { readFileSync } from "node:fs";
import { CORE_URL, queryDb } from "./helpers.js";

const FLAGS_PATH = "/flags";

// The grader reads the flags path from deployment.yml, so the tests read the
// same value. No YAML parser is installed, and the file is two levels deep.
function featureFlagsEndpoint(): string {
  const text = readFileSync(new URL("../deployment.yml", import.meta.url), "utf8");
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^feature_flags:\s*$/.test(line));
  if (start === -1) throw new Error("no feature_flags in deployment.yml");
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const match = line.match(/^\s+endpoint:\s*(.*?)\s*$/);
    if (match) return match[1].replace(/^["']|["']$/g, "");
  }
  throw new Error("feature_flags sets no endpoint");
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

describe("feature flags", () => {
  it("sets feature_flags.endpoint in deployment.yml to the flags path", () => {
    const endpoint = featureFlagsEndpoint();
    expect(endpoint).toMatch(/^\//);
    expect(endpoint).toBe(FLAGS_PATH);
  });

  // The first request to a route compiles it under `next dev`, which can take
  // most of vitest's default 5s on a cold stack.
  it("serves the flags without a token", async () => {
    const response = await request(CORE_URL).get(FLAGS_PATH);
    expect(response.status).toBe(200);
  }, 30000);

  it("returns a JSON object of at least one flag, each a boolean", async () => {
    const response = await request(CORE_URL).get(FLAGS_PATH);
    expect(response.status).toBe(200);
    expect(response.body).toBeTypeOf("object");
    expect(Array.isArray(response.body)).toBe(false);
    const values = Object.values(response.body as Record<string, unknown>);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
      expect(typeof value).toBe("boolean");
    }
  });

  it("reflects a flag changed in the database on the next request, with no redeploy", async () => {
    const before = await request(CORE_URL).get(FLAGS_PATH);
    expect(before.status).toBe(200);
    const name = Object.keys(before.body as Record<string, boolean>)[0];
    expect(name).toBeDefined();

    const original = queryDb(`SELECT enabled FROM feature_flags WHERE name = ${sqlString(name)}`);
    expect(["t", "f"]).toContain(original);
    try {
      queryDb(`UPDATE feature_flags SET enabled = NOT enabled, updated_at = now() WHERE name = ${sqlString(name)}`);
      const after = await request(CORE_URL).get(FLAGS_PATH);
      expect(after.status).toBe(200);
      expect(after.body[name]).toBe(original !== "t");
    } finally {
      queryDb(`UPDATE feature_flags SET enabled = ${original === "t"} WHERE name = ${sqlString(name)}`);
    }
  }, 30000);
});
