import { Global, Inject, Injectable, Module, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";
import type { AppEnv } from "../../env.js";

export const VALKEY = Symbol("VALKEY");

@Injectable()
class ValkeyCloser implements OnModuleDestroy {
  constructor(@Inject(VALKEY) private readonly redis: Redis) {}

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}

@Global()
@Module({
  providers: [
    {
      provide: VALKEY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppEnv, true>) =>
        new Redis(config.get("VALKEY_URL", { infer: true }), {
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
          lazyConnect: true,
        }),
    },
    ValkeyCloser,
  ],
  exports: [VALKEY],
})
export class ValkeyModule {}
