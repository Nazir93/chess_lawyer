import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { DB_POOL } from "../../db/db.module.js";

const HEALTH_QUERY_TIMEOUT_MS = 2_000;

@Injectable()
export class PostgresHealthIndicator {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async ping(): Promise<{ up: boolean; message?: string }> {
    try {
      await Promise.race([
        this.pool.query("select 1"),
        new Promise<never>((_, reject) => {
          setTimeout(() => {
            reject(new Error("postgres health timeout"));
          }, HEALTH_QUERY_TIMEOUT_MS);
        }),
      ]);
      return { up: true };
    } catch (error) {
      return {
        up: false,
        message: error instanceof Error ? error.message : "postgres down",
      };
    }
  }
}
