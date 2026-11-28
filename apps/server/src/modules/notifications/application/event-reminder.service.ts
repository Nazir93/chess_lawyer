import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { EventsService } from "../../events/index.js";
import { SettingsService } from "../../settings/index.js";

@Injectable()
export class EventReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(EventReminderService.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly events: EventsService,
    private readonly settings: SettingsService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;

    this.timer = setInterval(() => {
      void this.tick().catch((err) => {
        this.log.warn(
          `reminder tick failed: ${err instanceof Error ? err.message : "unknown"}`,
        );
      });
    }, 60_000);
    this.log.log(`Event reminder poller started (role=${role})`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<number> {
    const br17 = (await this.settings.getBusinessRule("BR17")) as {
      hoursBefore: number[];
      skewMinutes: number;
    };
    const hoursList = Array.isArray(br17.hoursBefore) ? br17.hoursBefore : [24, 2];
    const skewMinutes = typeof br17.skewMinutes === "number" ? br17.skewMinutes : 5;

    let n = 0;
    for (const hoursBefore of hoursList) {
      const due = await this.events.listReminderDue({
        now,
        hoursBefore: Number(hoursBefore),
        skewMinutes,
      });
      for (const row of due) {
        await this.events.enqueueReminderOutbox({
          eventId: row.eventId,
          title: row.title,
          startAt: row.startAt,
          membershipId: row.membershipId,
          userId: row.userId,
          hoursBefore: Number(hoursBefore),
        });
        n += 1;
      }
    }
    if (n > 0) this.log.log(`Enqueued ${n} event reminder outbox row(s)`);
    return n;
  }
}
