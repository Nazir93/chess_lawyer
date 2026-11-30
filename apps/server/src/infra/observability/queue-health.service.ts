import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, isNull, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../db/db.module.js";
import { outboxMessages } from "../../db/schema/infra.js";

/**
 * Pushes queue lag to Uptime Kuma every 60s (AC-2).
 * Up when oldest unpublished outbox is under 5 minutes (or none).
 * Failed BullMQ jobs: not wired yet, treated as zero.
 */
@Injectable()
export class QueueHealthService implements OnModuleInit {
  private readonly logger = new Logger(QueueHealthService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    const url = this.config.get<string>("UPTIME_KUMA_PUSH_URL_QUEUE") ?? "";
    if (!url) {
      this.logger.log("UPTIME_KUMA_PUSH_URL_QUEUE unset; queue push disabled");
      return;
    }
    void this.tick(url);
    this.timer = setInterval(() => {
      void this.tick(url);
    }, 60_000);
  }

  async tick(url: string): Promise<void> {
    try {
      const rows = await this.db
        .select({
          oldest: sql<Date | null>`min(${outboxMessages.createdAt})`,
        })
        .from(outboxMessages)
        .where(and(isNull(outboxMessages.publishedAt)));
      const oldest = rows[0]?.oldest ? new Date(rows[0].oldest) : null;
      const lagMs = oldest ? Date.now() - oldest.getTime() : 0;
      const up = lagMs < 5 * 60_000;
      const msg = up ? `outbox-lag-ms=${lagMs}` : `outbox-lag-ms=${lagMs}-over-5m`;
      await fetch(
        `${url}${url.includes("?") ? "&" : "?"}status=${up ? "up" : "down"}&msg=${encodeURIComponent(msg)}`,
      );
    } catch (error) {
      this.logger.warn(
        `queue health push failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}
