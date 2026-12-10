import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { memberRatings, ratingLedger } from "../../../db/schema/rating.js";
import { newId } from "../../../db/uuid.js";
import { FORMULA_VERSION, START_RATING } from "../domain/elo.js";

@Injectable()
export class RatingStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async ensureMember(memberId: string) {
    const existing = await this.db
      .select()
      .from(memberRatings)
      .where(eq(memberRatings.memberId, memberId))
      .limit(1);
    if (existing[0]) return existing[0];
    const [row] = await this.db
      .insert(memberRatings)
      .values({
        memberId,
        lccRating: START_RATING,
        ratedGamesCount: 0,
      })
      .onConflictDoNothing()
      .returning();
    if (row) return row;
    const again = await this.db
      .select()
      .from(memberRatings)
      .where(eq(memberRatings.memberId, memberId))
      .limit(1);
    return again[0]!;
  }

  /** Read-only: missing rows are absent (callers fall back to start rating). */
  async getMembers(memberIds: string[]) {
    if (memberIds.length === 0) return [];
    return this.db
      .select()
      .from(memberRatings)
      .where(inArray(memberRatings.memberId, memberIds));
  }

  async latestRunForTournament(tournamentId: string) {
    const rows = await this.db
      .select()
      .from(ratingLedger)
      .where(eq(ratingLedger.tournamentId, tournamentId))
      .orderBy(desc(ratingLedger.calculatedAt), desc(ratingLedger.id))
      .limit(1);
    return rows[0]?.calculationRunId ?? null;
  }

  /** Latest calculationRunId per tournament (tournament-level, not per member). */
  async latestRunsForTournaments(
    tournamentIds: string[],
  ): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    if (tournamentIds.length === 0) return out;
    for (const id of tournamentIds) {
      const runId = await this.latestRunForTournament(id);
      if (runId) out.set(id, runId);
    }
    return out;
  }

  async deltasInRun(
    memberIds: string[],
    calculationRunId: string,
  ): Promise<Map<string, number>> {
    const ledger = await this.ledgerInRun(memberIds, calculationRunId);
    const out = new Map<string, number>();
    for (const [memberId, row] of ledger) {
      out.set(memberId, row.delta);
    }
    return out;
  }

  /** Latest-run ledger rows: delta + oldRating (spec 0062). */
  async ledgerInRun(
    memberIds: string[],
    calculationRunId: string,
  ): Promise<Map<string, { delta: number; oldRating: number }>> {
    const out = new Map<string, { delta: number; oldRating: number }>();
    if (memberIds.length === 0) return out;
    const rows = await this.db
      .select({
        memberId: ratingLedger.memberId,
        delta: ratingLedger.delta,
        oldRating: ratingLedger.oldRating,
      })
      .from(ratingLedger)
      .where(
        and(
          eq(ratingLedger.calculationRunId, calculationRunId),
          inArray(ratingLedger.memberId, memberIds),
        ),
      );
    for (const r of rows) {
      if (r.memberId == null) continue;
      out.set(r.memberId, { delta: r.delta, oldRating: r.oldRating });
    }
    return out;
  }

  async applyRun(input: {
    tournamentId: string;
    calculationRunId: string;
    entries: Array<{
      memberId: string;
      oldRating: number;
      delta: number;
      newRating: number;
      gamesPlayed: number;
    }>;
  }) {
    await this.db.transaction(async (tx) => {
      if (input.entries.length > 0) {
        await tx.insert(ratingLedger).values(
          input.entries.map((e) => ({
            id: newId(),
            memberId: e.memberId,
            tournamentId: input.tournamentId,
            calculationRunId: input.calculationRunId,
            oldRating: e.oldRating,
            delta: e.delta,
            newRating: e.newRating,
            formulaVersion: FORMULA_VERSION,
          })),
        );
      }
      for (const e of input.entries) {
        const current = await tx
          .select()
          .from(memberRatings)
          .where(eq(memberRatings.memberId, e.memberId))
          .limit(1);
        const prev = current[0];
        const games = (prev?.ratedGamesCount ?? 0) + e.gamesPlayed;
        if (prev) {
          await tx
            .update(memberRatings)
            .set({
              lccRating: e.newRating,
              ratedGamesCount: games,
              updatedAt: new Date(),
            })
            .where(eq(memberRatings.memberId, e.memberId));
        } else {
          await tx.insert(memberRatings).values({
            memberId: e.memberId,
            lccRating: e.newRating,
            ratedGamesCount: games,
          });
        }
      }
    });
  }

  async listLedger(input: { memberId?: string; limit: number }) {
    const rows = await this.db
      .select()
      .from(ratingLedger)
      .where(input.memberId ? eq(ratingLedger.memberId, input.memberId) : undefined)
      .orderBy(desc(ratingLedger.calculatedAt), desc(ratingLedger.id))
      .limit(input.limit);
    return rows;
  }

  /** Reset every current rating row to start. Ledger history is untouched. */
  async resetAllMembersToStart() {
    await this.db.update(memberRatings).set({
      lccRating: START_RATING,
      ratedGamesCount: 0,
      updatedAt: new Date(),
    });
  }

  async getMemberRow(memberId: string) {
    const rows = await this.db
      .select()
      .from(memberRatings)
      .where(eq(memberRatings.memberId, memberId))
      .limit(1);
    return rows[0] ?? null;
  }

  async deltaInRun(memberId: string, calculationRunId: string) {
    const rows = await this.db
      .select()
      .from(ratingLedger)
      .where(
        and(
          eq(ratingLedger.memberId, memberId),
          eq(ratingLedger.calculationRunId, calculationRunId),
        ),
      )
      .limit(1);
    return rows[0]?.delta ?? null;
  }
}
