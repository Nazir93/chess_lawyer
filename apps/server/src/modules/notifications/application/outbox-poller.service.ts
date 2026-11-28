import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { AnnouncementOutboxConsumer } from "./announcement-outbox.consumer.js";
import { ApplicationOutboxConsumer } from "./application-outbox.consumer.js";
import { EventOutboxConsumer } from "./event-outbox.consumer.js";
import { LeadOutboxConsumer } from "./lead-outbox.consumer.js";
import { MembershipOutboxConsumer } from "./membership-outbox.consumer.js";

@Injectable()
export class OutboxPollerService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(OutboxPollerService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private draining = false;

  constructor(
    private readonly consumer: ApplicationOutboxConsumer,
    private readonly leadConsumer: LeadOutboxConsumer,
    private readonly eventConsumer: EventOutboxConsumer,
    private readonly membershipConsumer: MembershipOutboxConsumer,
    private readonly announcementConsumer: AnnouncementOutboxConsumer,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;

    this.timer = setInterval(() => {
      if (this.draining) return;
      this.draining = true;
      void this.tick()
        .catch((err) => {
          this.log.warn(
            `outbox tick failed: ${err instanceof Error ? err.message : "unknown"}`,
          );
        })
        .finally(() => {
          this.draining = false;
        });
    }, 3_000);
    this.log.log(`Outbox poller started (role=${role})`);
  }

  private async tick(): Promise<void> {
    const runs: Array<[string, () => Promise<number>]> = [
      ["application", () => this.consumer.drain()],
      ["lead", () => this.leadConsumer.drain()],
      ["event", () => this.eventConsumer.drain()],
      ["membership", () => this.membershipConsumer.drain()],
      ["announcement", () => this.announcementConsumer.drain()],
    ];
    for (const [name, run] of runs) {
      try {
        const n = await run();
        if (n > 0) this.log.log(`Drained ${n} ${name} outbox row(s)`);
      } catch (err) {
        this.log.warn(
          `${name} outbox drain failed: ${err instanceof Error ? err.message : "unknown"}`,
        );
      }
    }
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
