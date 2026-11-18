// Creates a user (and their company, if it does not exist yet) with a properly hashed password.
// Use this on a real deployment instead of the seed accounts, which all share the password "password123".
//
//   DATABASE_URL=postgres://... node db/create-user.ts --email you@company.com --password '<strong password>' \
//     --company "Your Company" [--role admin|recruiter|interviewer]

import { Client } from "pg";
import { hashPassword, loadConfig } from "@cps-template/shared";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

const email = arg("email")?.trim().toLowerCase();
const password = arg("password");
const company = arg("company")?.trim();
const role = arg("role") ?? "admin";

if (!email || !password || !company || !["admin", "recruiter", "interviewer"].includes(role)) {
  console.error('usage: node db/create-user.ts --email <email> --password <password> --company "<name>" [--role admin|recruiter|interviewer]');
  process.exit(1);
}
if (password.length < 10) {
  console.error("the password must be at least 10 characters");
  process.exit(1);
}

const client = new Client({ connectionString: loadConfig().databaseUrl });
await client.connect();
try {
  await client.query("BEGIN");
  const existing = await client.query<{ id: string }>("SELECT id FROM companies WHERE name = $1 ORDER BY created_at LIMIT 1", [company]);
  const companyId =
    existing.rows[0]?.id ??
    (await client.query<{ id: string }>("INSERT INTO companies (name) VALUES ($1) RETURNING id", [company])).rows[0].id;
  await client.query("INSERT INTO users (company_id, email, password_hash, role) VALUES ($1, $2, $3, $4)", [
    companyId,
    email,
    hashPassword(password),
    role,
  ]);
  await client.query("COMMIT");
  console.log(`Created ${role} ${email} at ${company}.`);
} catch (error) {
  await client.query("ROLLBACK");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
