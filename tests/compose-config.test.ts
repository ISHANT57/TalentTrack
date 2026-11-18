import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Inside the core container, `localhost` is core itself, so core must reach
// svc-scheduling by its compose service name. CI supplies its own SCHEDULING_URL,
// which hides a bad default here, so this test reads the compose file a fresh
// clone uses and resolves the value the way compose does when .env sets nothing.
function coreServiceBlock(): string[] {
  const text = readFileSync(new URL("../docker-compose.yml", import.meta.url), "utf8");
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^ {2}core:\s*$/.test(line));
  if (start === -1) throw new Error("no core service in docker-compose.yml");
  const block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^ {2}\S/.test(line) || /^\S/.test(line)) break;
    block.push(line);
  }
  return block;
}

function coreEnvDefault(name: string): string {
  const line = coreServiceBlock().find((l) => l.trim().startsWith(`${name}:`));
  if (line === undefined) throw new Error(`core service sets no ${name}`);
  const raw = line.slice(line.indexOf(":") + 1).trim().replace(/^["']|["']$/g, "");
  // ${NAME:-default} resolves to "default" when NAME is unset or empty.
  const substitution = raw.match(/^\$\{[A-Z_]+:-(.*)\}$/);
  return substitution ? substitution[1] : raw;
}

describe("docker-compose.yml", () => {
  it("defaults the core service's SCHEDULING_URL to the scheduling service", () => {
    expect(coreEnvDefault("SCHEDULING_URL")).toBe("http://scheduling:3002");
  });
});
