import { describe, it, expect, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { queryDb } from "./helpers.js";

// make backup and make restore run from the repo root, the way a teammate runs them.
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const BACKUPS_DIR = fileURLToPath(new URL("../backups/", import.meta.url));

function make(...args: string[]): string {
  return execFileSync("make", ["--no-print-directory", ...args], { cwd: REPO_ROOT, encoding: "utf8" });
}

function dumpFiles(): string[] {
  return existsSync(BACKUPS_DIR) ? readdirSync(BACKUPS_DIR).filter((name) => name.endsWith(".sql")) : [];
}

// Row counts of the tables the report says went missing, as one comparable string.
function rowCounts(): string {
  return queryDb(
    "SELECT (SELECT count(*) FROM candidates) || ',' || (SELECT count(*) FROM jobs) || ',' || (SELECT count(*) FROM applications)",
  );
}

describe("make backup and make restore", () => {
  const created: string[] = [];

  afterAll(() => {
    for (const name of created) rmSync(`${BACKUPS_DIR}${name}`, { force: true });
  });

  it("restores a damaged database to what make backup dumped", () => {
    const before = rowCounts();
    const existing = new Set(dumpFiles());

    make("backup");
    const newDumps = dumpFiles().filter((name) => !existing.has(name));
    created.push(...newDumps);
    expect(newDumps).toHaveLength(1);
    expect(readFileSync(`${BACKUPS_DIR}${newDumps[0]}`, "utf8")).toContain("CREATE TABLE");

    // Damage the database: every candidate, job and application is gone.
    queryDb("TRUNCATE candidates, jobs CASCADE");
    expect(rowCounts()).toBe("0,0,0");

    make("restore", `FILE=backups/${newDumps[0]}`);
    expect(rowCounts()).toBe(before);
  }, 60_000);
});
