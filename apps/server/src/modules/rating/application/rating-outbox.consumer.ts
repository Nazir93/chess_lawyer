import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { RatingService } from "./rating.service.js";

const TOPICS = [
  "tournament.published",
  "tournament.corrected",
  "membership.granted",
] as const;

@Injectable()
export class RatingOutboxConsumer {
  private readonly log = new Logger(RatingOutboxConsumer.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly rating: RatingService,
  ) {}

  async drain(limit = 20): Promise<number> {
    const rows = await this.db
      .select()
      .from(outboxMessages)
      .where(
        and(
          isNull(outboxMessages.publishedAt),
          inArray(outboxMessages.topic, [...TOPICS]),
        ),
      )
      .orderBy(asc(outboxMessages.createdAt), asc(outboxMessages.id))
      .limit(limit);

    let n = 0;
    for (const row of rows) {
      try {
        await this.process(row);
        n += 1;
      } catch (error) {
        this.log.warn(
          `rating outbox ${row.id} failed: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
    return n;
  }

  private async process(row: typeof outboxMessages.$inferSelect) {
    const payload = (row.payload ?? {}) as {
      tournamentId?: string;
      membershipId?: string;
    };

    if (row.topic === "membership.granted" && payload.membershipId) {
      await this.rating.ensureSeed(payload.membershipId);
    } else if (row.topic === "tournament.published" && payload.tournamentId) {
      await this.rating.onTournamentPublished(payload.tournamentId);
    } else if (row.topic === "tournament.corrected" && payload.tournamentId) {
      await this.rating.onTournamentCorrected(payload.tournamentId);
    }

    await this.db
      .update(outboxMessages)
      .set({ publishedAt: new Date() })
      .where(eq(outboxMessages.id, row.id));
  }
}
