import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Running a package.json script against a database that already holds data must
// not delete that data. CI runs against its own database, so calling a script
// there would wipe what the other tests share. This test reads the file a fresh
// clone uses and checks every script's command text instead.
function readScripts(): Record<string, string> {
  const text = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  const pkg = JSON.parse(text) as { scripts?: Record<string, string> };
  return pkg.scripts ?? {};
}

const DESTRUCTIVE = /DROP\s+SCHEMA|DROP\s+TABLE|DROP\s+DATABASE|TRUNCATE/i;

describe("package.json scripts", () => {
  it("has no script that drops or truncates existing data", () => {
    const offenders = Object.entries(readScripts())
      .filter(([, command]) => DESTRUCTIVE.test(command))
      .map(([name]) => name);
    expect(offenders).toEqual([]);
  });
});
