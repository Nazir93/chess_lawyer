import { Global, Inject, Injectable, Module, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import type { AppEnv } from "../env.js";
import { createDb, createPool, type AppDatabase } from "./client.js";

export const DB = Symbol("DB");
export const DB_POOL = Symbol("DB_POOL");

@Injectable()
class DbPoolCloser implements OnModuleDestroy {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) =>
        createPool(
          config.get("DATABASE_URL", { infer: true }),
          config.get("DATABASE_POOL_MAX", { infer: true }),
        ),
    },
    {
      provide: DB,
      inject: [DB_POOL],
      useFactory: (pool: Pool): AppDatabase => createDb(pool).db,
    },
    DbPoolCloser,
  ],
  exports: [DB, DB_POOL],
})
export class DbModule {}

export type { AppDatabase };
