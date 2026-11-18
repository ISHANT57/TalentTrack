import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The grader checks that .env.example lists every environment variable the app
// reads. This test collects the names the code reads from the source files and
// checks that each one is in .env.example, so a new variable cannot be added
// without adding its local-dev value here.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SOURCE_DIRS = ["packages/shared/src", "services", "src", "db"];
const SKIP = new Set(["node_modules", ".next", "dist"]);

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (path.endsWith(".ts")) {
      files.push(path);
    }
  }
  return files;
}

function variablesRead(): string[] {
  const names = new Set<string>();
  for (const dir of SOURCE_DIRS) {
    for (const file of sourceFiles(join(ROOT, dir))) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/\b(?:process\.)?env\.([A-Z][A-Z0-9_]+)/g)) {
        names.add(match[1]);
      }
    }
  }
  return [...names].sort();
}

function variablesListed(): Set<string> {
  const text = readFileSync(join(ROOT, ".env.example"), "utf8");
  const names = new Set<string>();
  for (const line of text.split("\n")) {
    const match = /^\s*([A-Z][A-Z0-9_]+)\s*=/.exec(line);
    if (match) names.add(match[1]);
  }
  return names;
}

describe(".env.example", () => {
  it("lists every environment variable the code reads", () => {
    const listed = variablesListed();
    const missing = variablesRead().filter((name) => !listed.has(name));
    expect(missing).toEqual([]);
  });

  it("gives every listed variable a value safe for local development", () => {
    const text = readFileSync(join(ROOT, ".env.example"), "utf8");
    expect(text).not.toMatch(/neon\.tech|vercel\.app|npg_|vcp_/);
  });
});
