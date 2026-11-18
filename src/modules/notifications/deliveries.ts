import { pool } from "@cps-template/shared";

export interface Delivery {
  id: string;
  recipient: string;
  template: string;
  data: Record<string, unknown>;
  created_at: string;
}

export async function createDelivery(
  recipient: string,
  template: string,
  data: Record<string, unknown>,
): Promise<Delivery> {
  const result = await pool.query<Delivery>(
    `INSERT INTO notify_deliveries (recipient, template, data)
     VALUES ($1, $2, $3)
     RETURNING id, recipient, template, data, created_at`,
    [recipient, template, JSON.stringify(data)],
  );
  return result.rows[0];
}

export async function listDeliveries(limit: number): Promise<Delivery[]> {
  const result = await pool.query<Delivery>(
    `SELECT id, recipient, template, data, created_at
     FROM notify_deliveries ORDER BY created_at DESC LIMIT $1`,
    [limit],
  );
  return result.rows;
}
