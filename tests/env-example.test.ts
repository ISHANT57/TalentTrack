import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// A new teammate sets up with `cp .env.example .env`, so .env.example alone must
// give svc-core everything login needs. CI supplies its own JWT_SECRET, which
// hides a missing value here, so this test reads the file a fresh clone uses.
function readEnvExample(): Record<string, string> {
  const text = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return values;
}

describe(".env.example", () => {
  it("sets a non-empty JWT_SECRET so a fresh clone can log in", () => {
    const env = readEnvExample();
    expect(env.JWT_SECRET ?? "").not.toBe("");
  });
});
