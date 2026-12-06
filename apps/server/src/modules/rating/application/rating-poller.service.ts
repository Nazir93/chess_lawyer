import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { RatingOutboxConsumer } from "./rating-outbox.consumer.js";

@Injectable()
export class RatingPollerService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RatingPollerService.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly consumer: RatingOutboxConsumer,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;
    this.timer = setInterval(() => {
      void this.consumer
        .drain()
        .then((n) => {
          if (n > 0) this.log.log(`Drained ${n} rating outbox row(s)`);
        })
        .catch((err) => {
          this.log.warn(
            `rating outbox drain failed: ${
              err instanceof Error ? err.message : "unknown"
            }`,
          );
        });
    }, 3_000);
    this.log.log(`Rating outbox poller started (role=${role})`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
