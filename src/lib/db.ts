import "server-only";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

type Query = (sql: string, params: unknown[]) => Promise<unknown[]>;

// Hosted Postgres (Neon, Supabase, ...).
async function connectToPostgres(connectionString: string): Promise<Query> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString, max: 5 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
  return async (sql, params) => (await pool.query(sql, params)).rows;
}

// Local development: Postgres compiled to WebAssembly, stored in ./.data
async function openLocalPostgres(): Promise<Query> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = process.env.LOCAL_DB_DIR ?? path.join(process.cwd(), ".data", "postgres");
  await mkdir(dataDir, { recursive: true });
  const db = await PGlite.create(dataDir);
  await db.exec(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
  return async (sql, params) => (await db.query(sql, params)).rows;
}

async function connect(): Promise<Query> {
  if (process.env.DATABASE_URL) return connectToPostgres(process.env.DATABASE_URL);
  if (process.env.VERCEL) throw new Error("DATABASE_URL must be set in production.");
  return openLocalPostgres();
}

// Kept on globalThis so hot reloads in development reuse one connection.
const store = globalThis as unknown as { dbConnection?: Promise<Query> };

export async function query<Row>(sql: string, params: unknown[] = []): Promise<Row[]> {
  store.dbConnection ??= connect().catch((error) => {
    store.dbConnection = undefined; // allow the next request to try again
    throw error;
  });
  const run = await store.dbConnection;
  return (await run(sql, params)) as Row[];
}
