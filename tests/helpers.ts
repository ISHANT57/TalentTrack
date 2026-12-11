import request from "supertest";
import { execFileSync } from "node:child_process";

// Each URL can be overridden with a TEST_ variable, for example when another
// project already holds port 3000 and core is published on a different host port.
// The names differ from the app's own SCHEDULING_URL and NOTIFY_URL settings, which
// point at container hostnames and must not leak into the tests.
export const CORE_URL = process.env.TEST_CORE_URL ?? "http://localhost:3000";
export const SCHEDULING_URL = process.env.TEST_SCHEDULING_URL ?? "http://localhost:3002";
export const NOTIFY_URL = process.env.TEST_NOTIFY_URL ?? "http://localhost:3003";

export const NORTHWIND_ADMIN = { email: "admin@northwind.test", password: "password123" };
export const ACME_ADMIN = { email: "admin@acme.test", password: "password123" };

export async function login(credentials: { email: string; password: string }): Promise<string> {
  const response = await request(CORE_URL).post("/auth/login").send(credentials);
  return response.body.token as string;
}

export function authHeader(token: string): { authorization: string } {
  return { authorization: `Bearer ${token}` };
}

// Fetches fixture ids the HTTP surface has no direct way to look up (e.g. "an
// application with an interview"). It runs psql through `docker compose exec`
// in the db container, never a Postgres client installed on the host.
export function queryDb(sql: string): string {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "db", "psql", "-U", "postgres", "-d", "ats", "-tAc", sql],
    { encoding: "utf8" },
  ).trim();
}
