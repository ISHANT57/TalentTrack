// Writes a dump of the running compose database to backups/<UTC timestamp>.sql and prints its path.
// pg_dump runs inside the db container, so nothing Postgres-related is needed on the host and the
// client always matches the server's major version. Works on Windows, macOS and Linux.
//
//   pnpm backup        (or: make backup)
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, renameSync, rmSync } from "node:fs";

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
const file = `backups/${stamp}.sql`;
const tmp = `${file}.tmp`;

mkdirSync("backups", { recursive: true });
const out = openSync(tmp, "w");
// --clean --if-exists lets restore drop and recreate every object, so it works on a damaged
// database, not only an empty one.
const result = spawnSync(
  "docker",
  ["compose", "exec", "-T", "db", "pg_dump", "-U", "postgres", "-d", "ats", "--clean", "--if-exists", "--no-owner", "--no-privileges"],
  { stdio: ["ignore", out, "inherit"] },
);
closeSync(out);

if (result.status !== 0) {
  rmSync(tmp, { force: true });
  console.error(`backup failed${result.error ? `: ${result.error.message}` : ""}`);
  process.exit(1);
}
renameSync(tmp, file);
console.log(file);
