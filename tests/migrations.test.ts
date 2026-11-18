import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { queryDb } from "./helpers.js";

const migrationsDir = new URL("../migrations/", import.meta.url);

// Migration ids sort oldest first because they start with a UTC timestamp.
function migrationIds(): string[] {
  return readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".up.sql"))
    .map((f) => f.replace(/\.up\.sql$/, ""))
    .sort();
}

function migrationSql(id: string, direction: "up" | "down"): string {
  return readFileSync(new URL(`${id}.${direction}.sql`, migrationsDir), "utf8");
}

// Every column and index outside node-pg-migrate's own table, as one string.
const SCHEMA_SIGNATURE_SQL = `
  SELECT coalesce((
    SELECT string_agg(
      table_name || '.' || column_name || ':' || data_type || ':' || is_nullable || ':' ||
        coalesce(column_default, ''),
      ',' ORDER BY table_name, column_name)
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name <> 'pgmigrations'
  ), '') || '|' || coalesce((
    SELECT string_agg(indexdef, ',' ORDER BY indexname)
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename <> 'pgmigrations'
  ), '')`;

// The schema with no migrations applied: no columns and no indexes.
const EMPTY_SCHEMA = "|";

// Pipes a script into psql in the db container. ON_ERROR_STOP makes psql exit
// non-zero on the first Postgres error, so execFileSync throws and the test fails.
function runPsqlScript(script: string): string[] {
  return execFileSync(
    "docker",
    [
      "compose", "exec", "-T", "db",
      "psql", "-U", "postgres", "-d", "ats", "-v", "ON_ERROR_STOP=1", "-qtA",
    ],
    { encoding: "utf8", input: script },
  ).trim().split(/\r?\n/);
}

function markedSignature(marker: string): string {
  return `SELECT '${marker}=' || (${SCHEMA_SIGNATURE_SQL});`;
}

function signatureAt(output: string[], marker: string): string | undefined {
  return output.find((line) => line.startsWith(`${marker}=`))?.slice(marker.length + 1);
}

describe("migrations", () => {
  it("has a .down.sql for every .up.sql", () => {
    const missing = migrationIds().filter(
      (id) => !existsSync(new URL(`${id}.down.sql`, migrationsDir)),
    );
    expect(missing).toEqual([]);
  });

  it("goes all the way down newest first and back up oldest first on the seeded database", () => {
    expect(Number(queryDb("SELECT count(*) FROM notes"))).toBeGreaterThan(0);
    const schemaBefore = queryDb(SCHEMA_SIGNATURE_SQL);

    // The schema is recorded after every step, so a down file that leaves part
    // of its migration behind fails here even if an older down file drops it.
    // Postgres DDL is transactional, so the ROLLBACK leaves the shared seeded
    // database exactly as the other test files expect it.
    const ids = migrationIds();
    const script = [
      "BEGIN;",
      ...[...ids].reverse().flatMap((id) => [migrationSql(id, "down"), markedSignature(`down:${id}`)]),
      ...ids.flatMap((id) => [migrationSql(id, "up"), markedSignature(`up:${id}`)]),
      "ROLLBACK;",
    ].join("\n");
    const output = runPsqlScript(script);

    // Newest first, in the order the down files ran, so a failure names the
    // first down file that left the schema wrong.
    for (let index = ids.length - 1; index >= 0; index -= 1) {
      const schemaWithoutIt = index === 0 ? EMPTY_SCHEMA : signatureAt(output, `up:${ids[index - 1]}`);
      expect(signatureAt(output, `down:${ids[index]}`), `after ${ids[index]}.down.sql`).toBe(schemaWithoutIt);
    }
    expect(signatureAt(output, `up:${ids[ids.length - 1]}`)).toBe(schemaBefore);
  }, 60000);
});
