import { describe, it, expect, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { queryDb } from "./helpers.js";

// The backup and restore scripts run from the repo root, the way `pnpm backup` and `make backup` run them.
// They are plain Node scripts, so this works on Windows as well as with make on macOS and Linux.
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const BACKUPS_DIR = fileURLToPath(new URL("../backups/", import.meta.url));

function script(name: string, ...args: string[]): string {
  return execFileSync(process.execPath, [`db/${name}.ts`, ...args], { cwd: REPO_ROOT, encoding: "utf8" });
}

function dumpFiles(): string[] {
  return existsSync(BACKUPS_DIR) ? readdirSync(BACKUPS_DIR).filter((name) => name.endsWith(".sql")) : [];
}

// Row counts of the tables that matter most, as one comparable string.
function rowCounts(): string {
  return queryDb(
    "SELECT (SELECT count(*) FROM candidates) || ',' || (SELECT count(*) FROM jobs) || ',' || (SELECT count(*) FROM applications)",
  );
}

describe("backup and restore", () => {
  const created: string[] = [];

  afterAll(() => {
    for (const name of created) rmSync(`${BACKUPS_DIR}${name}`, { force: true });
  });

  it("restores a damaged database to what the backup dumped", () => {
    const before = rowCounts();
    const existing = new Set(dumpFiles());

    const printed = script("backup").trim();
    const newDumps = dumpFiles().filter((name) => !existing.has(name));
    created.push(...newDumps);
    expect(newDumps).toHaveLength(1);
    expect(printed).toBe(`backups/${newDumps[0]}`);
    expect(readFileSync(`${BACKUPS_DIR}${newDumps[0]}`, "utf8")).toContain("CREATE TABLE");

    // Damage the database: every candidate, job and application is gone.
    queryDb("TRUNCATE candidates, jobs CASCADE");
    expect(rowCounts()).toBe("0,0,0");

    script("restore", printed);
    expect(rowCounts()).toBe(before);
  }, 120_000);

  it("refuses to restore a file that does not exist", () => {
    expect(() => script("restore", "backups/does-not-exist.sql")).toThrow();
  });
});
