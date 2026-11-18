import { pool } from "@cps-template/shared";

export const MAX_TAG_LENGTH = 30;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A malformed id cannot match a uuid column, so it is treated as not found
// instead of reaching Postgres, which would answer 500.
export async function candidateBelongsToCompany(id: string, companyId: string | null): Promise<boolean> {
  if (!UUID_PATTERN.test(id)) {
    return false;
  }
  const result = await pool.query("SELECT 1 FROM candidates WHERE id = $1 AND company_id = $2", [id, companyId]);
  return result.rows.length > 0;
}

// Returns the trimmed tag, or null when it is empty, too long, or holds a NUL
// byte (Postgres rejects NUL in text).
export function normalizeTag(tag: string): string | null {
  const trimmed = tag.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TAG_LENGTH || trimmed.includes("\u0000")) {
    return null;
  }
  return trimmed;
}

// Tags come back in alphabetical order.
export async function listTags(candidateId: string, companyId: string | null): Promise<string[]> {
  const result = await pool.query<{ tag: string }>(
    "SELECT tag FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 ORDER BY tag",
    [candidateId, companyId],
  );
  return result.rows.map((row) => row.tag);
}

// Adding the same tag twice is not an error and creates no duplicate, even for
// concurrent requests.
export async function addTag(candidateId: string, companyId: string | null, tag: string): Promise<void> {
  await pool.query(
    `INSERT INTO candidate_tags (company_id, candidate_id, tag)
     VALUES ($1, $2, $3)
     ON CONFLICT (candidate_id, tag) DO NOTHING`,
    [companyId, candidateId, tag],
  );
}

export async function removeTag(candidateId: string, companyId: string | null, tag: string): Promise<void> {
  // No stored tag can contain NUL, so there is nothing to delete for one.
  if (tag.includes("\u0000")) {
    return;
  }
  await pool.query(
    "DELETE FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 AND tag = $3",
    [candidateId, companyId, tag],
  );
}
