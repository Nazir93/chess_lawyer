import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema/index.js";

export type AppDatabase = ReturnType<typeof createDb>["db"];

export function createPool(connectionString: string, max = 10): Pool {
  return new Pool({
    connectionString,
    max,
    connectionTimeoutMillis: 5_000,
  });
}

export function createDb(pool: Pool) {
  const db = drizzle(pool, { schema });
  return { db, pool };
}
