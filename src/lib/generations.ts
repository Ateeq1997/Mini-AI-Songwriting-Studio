import "server-only";
import { query } from "./db";
import type { Generation, GenerationType } from "./types";

type Row = {
  id: string;
  type: GenerationType;
  input: Generation["input"];
  output: string;
  credits_used: number;
  created_at: Date;
};

const toGeneration = (row: Row): Generation => ({
  id: row.id,
  type: row.type,
  input: row.input,
  output: row.output,
  creditsUsed: row.credits_used,
  createdAt: new Date(row.created_at).toISOString(),
});

export async function listGenerations(userId: string) {
  const rows = await query<Row>(
    `SELECT id, type, input, output, credits_used, created_at
       FROM generations WHERE user_id = $1
      ORDER BY created_at DESC LIMIT 50`,
    [userId],
  );
  return rows.map(toGeneration);
}

/**
 * Charges the user and saves the result in ONE SQL statement, so either both
 * happen or neither does. "credits >= cost" is checked while the user's row is
 * locked, so simultaneous requests can never overspend.
 * Returns null if the user can no longer afford it.
 */
export async function chargeAndSave(
  userId: string,
  type: GenerationType,
  cost: number,
  input: unknown,
  output: string,
) {
  const [row] = await query<Row & { credits: number }>(
    `WITH charged AS (
       UPDATE users SET credits = credits - $2::int
        WHERE id = $1::uuid AND credits >= $2::int
        RETURNING id, credits
     ), saved AS (
       INSERT INTO generations (user_id, type, input, output, credits_used)
       SELECT id, $3::text, $4::jsonb, $5::text, $2::int FROM charged
       RETURNING *
     )
     SELECT saved.*, charged.credits FROM saved, charged`,
    [userId, cost, type, JSON.stringify(input), output],
  );
  return row ? { generation: toGeneration(row), credits: row.credits } : null;
}
