import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { LeadsService } from "./leads.service.js";

/** BR15 retention purge (hourly when worker/local api). */
@Injectable()
export class LeadPurgeService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(LeadPurgeService.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly leads: LeadsService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;

    this.timer = setInterval(
      () => {
        void this.leads.purgeExpired().then((n) => {
          if (n > 0) this.log.log(`Purged ${n} lead(s) by BR15`);
        });
      },
      60 * 60 * 1000,
    );
    this.log.log(`Lead BR15 purge scheduler started (role=${role})`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
