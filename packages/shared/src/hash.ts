import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_PREFIX = "scrypt";
const SCRYPT_COST = 16384;
const KEY_LENGTH = 64;

// New passwords are salted and hashed with scrypt, stored as `scrypt$<cost>$<salt hex>$<key hex>`.
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, KEY_LENGTH, { N: SCRYPT_COST, r: 8, p: 1 });
  return `${SCRYPT_PREFIX}$${SCRYPT_COST}$${salt.toString("hex")}$${key.toString("hex")}`;
}

function sameBytes(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

// Accepts scrypt hashes and the unsalted MD5 hex hashes the seed data uses, so older rows still log in.
// New code should only ever write hashPassword() values.
export function verifyPassword(password: string, stored: string): boolean {
  if (stored.startsWith(`${SCRYPT_PREFIX}$`)) {
    const [, cost, salt, key] = stored.split("$");
    if (!cost || !salt || !key) {
      return false;
    }
    const expected = Buffer.from(key, "hex");
    const actual = scryptSync(password, Buffer.from(salt, "hex"), expected.length, {
      N: Number(cost),
      r: 8,
      p: 1,
    });
    return sameBytes(actual, expected);
  }
  const legacy = createHash("md5").update(password).digest("hex");
  return sameBytes(Buffer.from(legacy), Buffer.from(stored));
}
