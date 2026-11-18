import request from "supertest";
import { execFileSync } from "node:child_process";

export const CORE_URL = "http://localhost:3000";
export const SCHEDULING_URL = "http://localhost:3002";
export const NOTIFY_URL = "http://localhost:3003";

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
