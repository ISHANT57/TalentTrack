// node-pg-migrate config and checksum verification.
//
// migrations/ holds each migration as separate .up.sql and .down.sql files, and
// applied migrations are checksummed. Neither is default node-pg-migrate
// behaviour: its plain-SQL loader normally reads one file per migration
// (Up/Down comment markers), and its own tracking table has no checksum
// column. This script configures node-pg-migrate's grouped SQL loader
// (`loader: "sql"`) to read the up/down pairs, and adds a checksum column to
// node-pg-migrate's own `pgmigrations` table instead of creating a second
// table.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { runner } from "node-pg-migrate";
import { loadConfig } from "@cps-template/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "..", "migrations");
const migrationsTable = "pgmigrations";

interface TrackedMigrationRow {
  name: string;
  checksum: string | null;
}

function computeChecksums(): Map<string, string> {
  // Only the `.up.sql` is checksummed: it is what was applied. Adding or
  // editing a `.down.sql` later must not make an applied migration look
  // tampered with, or `make migrate` would refuse to run on every database
  // that already applied it.
  const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".up.sql"));
  const groups = new Map<string, string[]>();
  for (const file of files) {
    const id = file.replace(/\.(up|down)\.sql$/, "");
    const list = groups.get(id) ?? [];
    list.push(file);
    groups.set(id, list);
  }

  const checksums = new Map<string, string>();
  for (const [id, groupFiles] of groups) {
    const content = groupFiles
      .sort()
      .map((f) => readFileSync(path.join(migrationsDir, f), "utf8"))
      .join("\n");
    checksums.set(id, createHash("sha256").update(content).digest("hex"));
  }
  return checksums;
}

async function verifyChecksumsBeforeRun(
  client: Client,
  checksums: Map<string, string>,
): Promise<void> {
  await client.query(
    `CREATE TABLE IF NOT EXISTS ${migrationsTable} (id serial PRIMARY KEY, name varchar(255) NOT NULL, run_on timestamp NOT NULL)`,
  );
  await client.query(
    `ALTER TABLE ${migrationsTable} ADD COLUMN IF NOT EXISTS checksum text`,
  );

  const result = await client.query(
    `SELECT name, checksum FROM ${migrationsTable}`,
  );
  const rows = result.rows as TrackedMigrationRow[];

  for (const row of rows) {
    const expected = checksums.get(row.name);
    if (expected && row.checksum && row.checksum !== expected) {
      throw new Error(
        `Migration "${row.name}" has changed since it was applied ` +
          `(checksum mismatch). Applied migrations must never be edited — ` +
          `write a new migration instead.`,
      );
    }
  }
}

async function recordChecksumsAfterRun(
  client: Client,
  checksums: Map<string, string>,
): Promise<void> {
  for (const [name, checksum] of checksums) {
    await client.query(
      `UPDATE ${migrationsTable} SET checksum = $1 WHERE name = $2 AND checksum IS DISTINCT FROM $1`,
      [checksum, name],
    );
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const databaseUrl = config.migrationDatabaseUrl;
  const checksums = computeChecksums();

  const preClient = new Client({ connectionString: databaseUrl });
  await preClient.connect();
  try {
    await verifyChecksumsBeforeRun(preClient, checksums);
  } finally {
    await preClient.end();
  }

  await runner({
    databaseUrl,
    dir: migrationsDir,
    migrationsTable,
    direction: "up",
    migrationLoaderStrategies: [{ extensions: [".sql"], loader: "sql" }],
    logger: console,
  });

  const postClient = new Client({ connectionString: databaseUrl });
  await postClient.connect();
  try {
    await recordChecksumsAfterRun(postClient, checksums);
  } finally {
    await postClient.end();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
