import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { LeadsService } from "./leads.service.js";

@Injectable()
export class InviteRedeemedConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(InviteRedeemedConsumer.name);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly leads: LeadsService,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  onModuleInit(): void {
    const role = this.config.get("ROLE", { infer: true });
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const enabled = role === "worker" || (role === "api" && appEnv === "local");
    if (!enabled) return;
    this.timer = setInterval(() => {
      void this.drain().then((n) => {
        if (n > 0) this.log.log(`Handled ${n} invite.redeemed outbox row(s)`);
      });
    }, 3_000);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async drain(limit = 20): Promise<number> {
    const rows = await this.db
      .select()
      .from(outboxMessages)
      .where(
        and(
          isNull(outboxMessages.publishedAt),
          inArray(outboxMessages.topic, ["invite.redeemed"]),
        ),
      )
      .limit(limit);

    let done = 0;
    for (const row of rows) {
      try {
        const payload = row.payload as { inviteId?: string };
        if (payload.inviteId) {
          await this.leads.onInviteRedeemed(payload.inviteId);
        }
        await this.db
          .update(outboxMessages)
          .set({ publishedAt: new Date() })
          .where(eq(outboxMessages.id, row.id));
        done += 1;
      } catch (error) {
        this.log.warn(
          `invite.redeemed ${row.id}: ${error instanceof Error ? error.message : "unknown"}`,
        );
      }
    }
    return done;
  }
}
