// Restores the running compose database from a dump written by db/backup.ts, in one transaction,
// so a failed restore leaves the database as it was. Works on Windows, macOS and Linux.
//
//   pnpm restore backups/<file>.sql      (or: make restore FILE=backups/<file>.sql)
// The argument may also be just the file name under backups/.
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, openSync } from "node:fs";

const arg = process.argv[2];
if (!arg) {
  console.error("usage: pnpm restore backups/<file>.sql");
  process.exit(1);
}
const file = existsSync(arg) ? arg : `backups/${arg}`;
if (!existsSync(file)) {
  console.error(`restore: ${arg} not found`);
  process.exit(1);
}

const input = openSync(file, "r");
const result = spawnSync(
  "docker",
  [
    "compose", "exec", "-T", "-e", "PGOPTIONS=-c client_min_messages=warning", "db",
    "psql", "-U", "postgres", "-d", "ats", "-q", "-o", "/dev/null", "-v", "ON_ERROR_STOP=1", "--single-transaction",
  ],
  { stdio: [input, "inherit", "inherit"] },
);
closeSync(input);

if (result.status !== 0) {
  console.error(`restore failed${result.error ? `: ${result.error.message}` : ""}`);
  process.exit(1);
}
console.log(`restored ${file}`);
