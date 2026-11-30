import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { EventsService } from "./events.service.js";

@Injectable()
export class SeatOfferExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(SeatOfferExpiryService.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly events: EventsService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;

    this.timer = setInterval(() => {
      void this.events
        .expireSeatOffers()
        .then((n) => {
          if (n > 0) this.log.log(`Expired ${n} seat offer(s)`);
        })
        .catch((err) => {
          this.log.warn(
            `seat offer expiry failed: ${err instanceof Error ? err.message : "unknown"}`,
          );
        });
    }, 15_000);
    this.log.log(`Seat offer expiry poller started (role=${role})`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
