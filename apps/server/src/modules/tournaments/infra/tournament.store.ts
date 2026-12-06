import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, lte, ne, or, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { events, registrations } from "../../../db/schema/events.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { memberships } from "../../../db/schema/membership.js";
import { gamesResults, tournaments } from "../../../db/schema/tournaments.js";
import { newId } from "../../../db/uuid.js";
import type { GameResultCode } from "../domain/result-validation.js";

export type DashboardTournamentRow = {
  id: string;
  eventId: string;
  title: string;
  createdAt: Date;
};

@Injectable()
export class TournamentStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async findByEventId(eventId: string) {
    const rows = await this.db
      .select()
      .from(tournaments)
      .where(eq(tournaments.eventId, eventId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findById(id: string) {
    const rows = await this.db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async listPublishedIdsByPublishedAt(): Promise<string[]> {
    const rows = await this.db
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(inArray(tournaments.status, ["published", "corrected"]))
      .orderBy(asc(tournaments.publishedAt), asc(tournaments.id));
    return rows.map((r) => r.id);
  }

  /** Published/corrected tournaments for the given event ids (at most one per event). */
  async listPublishedByEventIds(eventIds: string[]) {
    if (eventIds.length === 0) return [];
    return this.db
      .select()
      .from(tournaments)
      .where(
        and(
          inArray(tournaments.eventId, eventIds),
          inArray(tournaments.status, ["published", "corrected"]),
        ),
      );
  }

  async listCurrentGamesForTournaments(tournamentIds: string[]) {
    if (tournamentIds.length === 0) return [];
    return this.db
      .select()
      .from(gamesResults)
      .where(
        and(
          inArray(gamesResults.tournamentId, tournamentIds),
          eq(gamesResults.isCurrent, true),
        ),
      )
      .orderBy(asc(gamesResults.roundNo), asc(gamesResults.boardNo));
  }

  async findEventTitleStart(eventId: string) {
    const rows = await this.db
      .select({
        title: events.title,
        startAt: events.startAt,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findEventBits(eventId: string) {
    const rows = await this.db
      .select({
        id: events.id,
        freePlayAfter: events.freePlayAfter,
        status: events.status,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    return rows[0] ?? null;
  }

  async listRegisteredMemberIds(eventId: string): Promise<string[]> {
    const rows = await this.db
      .select({ memberId: registrations.memberId })
      .from(registrations)
      .where(
        and(
          eq(registrations.eventId, eventId),
          inArray(registrations.status, ["registered", "attended", "offered"]),
        ),
      );
    return rows.map((r) => r.memberId);
  }

  async listCurrentGames(tournamentId: string) {
    return this.db
      .select()
      .from(gamesResults)
      .where(
        and(
          eq(gamesResults.tournamentId, tournamentId),
          eq(gamesResults.isCurrent, true),
        ),
      )
      .orderBy(asc(gamesResults.roundNo), asc(gamesResults.boardNo));
  }

  /**
   * Rated non-forfeit/bye current games for a member in published|corrected tournaments.
   * Uncapped — for W/D/L and tournamentsCount aggregates.
   */
  async listRatedPlayGamesForMember(memberId: string) {
    const rows = await this.db
      .select({
        tournamentId: gamesResults.tournamentId,
        whiteMemberId: gamesResults.whiteMemberId,
        blackMemberId: gamesResults.blackMemberId,
        result: gamesResults.result,
        ratingPolicy: tournaments.ratingPolicy,
      })
      .from(gamesResults)
      .innerJoin(tournaments, eq(tournaments.id, gamesResults.tournamentId))
      .where(
        and(
          eq(gamesResults.isCurrent, true),
          eq(gamesResults.isRated, true),
          inArray(tournaments.status, ["published", "corrected"]),
          inArray(tournaments.ratingPolicy, ["rated"]),
        ),
      );
    return rows.filter(
      (g) =>
        (g.whiteMemberId === memberId || g.blackMemberId === memberId) &&
        g.result !== "forfeit_white" &&
        g.result !== "forfeit_black" &&
        g.result !== "bye",
    );
  }

  /**
   * Distinct other published|corrected tournaments (excluding `exceptTournamentId`)
   * with ≥1 current non-bye game per member. Filtered in SQL by member ids.
   */
  async countOtherPublishedTournamentsForMembers(
    memberIds: string[],
    exceptTournamentId: string,
  ): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    for (const id of memberIds) out.set(id, 0);
    if (memberIds.length === 0) return out;
    const rows = await this.db
      .select({
        tournamentId: gamesResults.tournamentId,
        whiteMemberId: gamesResults.whiteMemberId,
        blackMemberId: gamesResults.blackMemberId,
        result: gamesResults.result,
      })
      .from(gamesResults)
      .innerJoin(tournaments, eq(tournaments.id, gamesResults.tournamentId))
      .where(
        and(
          eq(gamesResults.isCurrent, true),
          inArray(tournaments.status, ["published", "corrected"]),
          ne(tournaments.id, exceptTournamentId),
          ne(gamesResults.result, "bye"),
          or(
            inArray(gamesResults.whiteMemberId, memberIds),
            inArray(gamesResults.blackMemberId, memberIds),
          ),
        ),
      );
    const seen = new Map<string, Set<string>>();
    for (const id of memberIds) seen.set(id, new Set());
    for (const g of rows) {
      for (const mid of [g.whiteMemberId, g.blackMemberId]) {
        if (!mid || !seen.has(mid)) continue;
        seen.get(mid)!.add(g.tournamentId);
      }
    }
    for (const [mid, set] of seen) out.set(mid, set.size);
    return out;
  }

  /** Distinct rated published tournaments with ≥1 rated non-forfeit game per member. */
  async countRatedTournamentsForMembers(
    memberIds: string[],
  ): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    for (const id of memberIds) out.set(id, 0);
    if (memberIds.length === 0) return out;
    const rows = await this.db
      .select({
        tournamentId: gamesResults.tournamentId,
        whiteMemberId: gamesResults.whiteMemberId,
        blackMemberId: gamesResults.blackMemberId,
        result: gamesResults.result,
      })
      .from(gamesResults)
      .innerJoin(tournaments, eq(tournaments.id, gamesResults.tournamentId))
      .where(
        and(
          eq(gamesResults.isCurrent, true),
          eq(gamesResults.isRated, true),
          inArray(tournaments.status, ["published", "corrected"]),
          eq(tournaments.ratingPolicy, "rated"),
        ),
      );
    const seen = new Map<string, Set<string>>();
    for (const id of memberIds) seen.set(id, new Set());
    for (const g of rows) {
      if (
        g.result === "forfeit_white" ||
        g.result === "forfeit_black" ||
        g.result === "bye"
      ) {
        continue;
      }
      for (const mid of [g.whiteMemberId, g.blackMemberId]) {
        if (!mid || !seen.has(mid)) continue;
        seen.get(mid)!.add(g.tournamentId);
      }
    }
    for (const [mid, set] of seen) out.set(mid, set.size);
    return out;
  }

  async membershipLabels(memberIds: string[]) {
    if (memberIds.length === 0)
      return new Map<string, { number: string; userId: string }>();
    const rows = await this.db
      .select({
        id: memberships.id,
        number: memberships.number,
        userId: memberships.userId,
      })
      .from(memberships)
      .where(inArray(memberships.id, memberIds));
    return new Map(rows.map((r) => [r.id, { number: r.number, userId: r.userId }]));
  }

  async replaceDraftGames(
    tournamentId: string,
    actorId: string,
    games: Array<{
      roundNo: number | null;
      boardNo: number | null;
      whiteMemberId: string | null;
      blackMemberId: string | null;
      result: GameResultCode;
      isRated: boolean;
    }>,
  ) {
    await this.db.transaction(async (tx) => {
      await tx.delete(gamesResults).where(eq(gamesResults.tournamentId, tournamentId));
      if (games.length === 0) return;
      await tx.insert(gamesResults).values(
        games.map((g) => ({
          id: newId(),
          tournamentId,
          lineageId: newId(),
          version: 1,
          roundNo: g.roundNo,
          boardNo: g.boardNo,
          whiteMemberId: g.whiteMemberId,
          blackMemberId: g.blackMemberId,
          result: g.result,
          isRated: g.isRated,
          isCurrent: true,
          createdBy: actorId,
        })),
      );
    });
  }

  async setStatus(
    tournamentId: string,
    status: "draft" | "submitted" | "published" | "corrected",
    opts?: { publishedBy?: string; outbox?: { topic: string; payload: object } },
  ) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(tournaments)
        .set({
          status,
          ...(status === "published"
            ? {
                publishedAt: new Date(),
                publishedBy: opts?.publishedBy ?? null,
              }
            : {}),
        })
        .where(eq(tournaments.id, tournamentId));
      if (opts?.outbox) {
        await tx.insert(outboxMessages).values({
          id: newId(),
          topic: opts.outbox.topic,
          payload: opts.outbox.payload,
        });
      }
    });
  }

  async correctGame(input: {
    tournamentId: string;
    lineageId: string;
    actorId: string;
    result: GameResultCode;
    isRated: boolean;
    whiteMemberId: string | null;
    blackMemberId: string | null;
    roundNo: number | null;
    boardNo: number | null;
  }) {
    return this.db.transaction(async (tx) => {
      const current = await tx
        .select()
        .from(gamesResults)
        .where(
          and(
            eq(gamesResults.tournamentId, input.tournamentId),
            eq(gamesResults.lineageId, input.lineageId),
            eq(gamesResults.isCurrent, true),
          ),
        )
        .limit(1);
      const prev = current[0];
      if (!prev) return null;
      await tx
        .update(gamesResults)
        .set({ isCurrent: false })
        .where(eq(gamesResults.id, prev.id));
      const [row] = await tx
        .insert(gamesResults)
        .values({
          id: newId(),
          tournamentId: input.tournamentId,
          lineageId: input.lineageId,
          version: prev.version + 1,
          roundNo: input.roundNo,
          boardNo: input.boardNo,
          whiteMemberId: input.whiteMemberId,
          blackMemberId: input.blackMemberId,
          result: input.result,
          isRated: input.isRated,
          isCurrent: true,
          createdBy: input.actorId,
          supersedesId: prev.id,
        })
        .returning();
      await tx
        .update(tournaments)
        .set({ status: "corrected" })
        .where(eq(tournaments.id, input.tournamentId));
      await tx.insert(outboxMessages).values({
        id: newId(),
        topic: "tournament.corrected",
        payload: {
          tournamentId: input.tournamentId,
          lineageId: input.lineageId,
          gameId: row!.id,
        },
      });
      return row!;
    });
  }

  async listSubmittedForDashboard(
    eventIds: string[] | null,
    limit: number,
  ): Promise<{ total: number; items: DashboardTournamentRow[] }> {
    if (eventIds !== null && eventIds.length === 0) {
      return { total: 0, items: [] };
    }
    const conds = [eq(tournaments.status, "submitted"), ne(events.status, "cancelled")];
    if (eventIds !== null) conds.push(inArray(tournaments.eventId, eventIds));
    const where = and(...conds);
    const [countRow] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(tournaments)
      .innerJoin(events, eq(tournaments.eventId, events.id))
      .where(where);
    const items = await this.db
      .select({
        id: tournaments.id,
        eventId: tournaments.eventId,
        title: events.title,
        createdAt: tournaments.createdAt,
      })
      .from(tournaments)
      .innerJoin(events, eq(tournaments.eventId, events.id))
      .where(where)
      .orderBy(asc(tournaments.createdAt), asc(tournaments.id))
      .limit(limit);
    return { total: countRow?.n ?? 0, items };
  }

  async listDraftDueForDashboard(
    eventIds: string[] | null,
    now: Date,
    limit: number,
  ): Promise<{ total: number; items: DashboardTournamentRow[] }> {
    if (eventIds !== null && eventIds.length === 0) {
      return { total: 0, items: [] };
    }
    const conds = [
      eq(tournaments.status, "draft"),
      inArray(events.status, ["published", "registration_closed", "completed"]),
      lte(events.startAt, now),
      ne(events.status, "cancelled"),
    ];
    if (eventIds !== null) conds.push(inArray(tournaments.eventId, eventIds));
    const where = and(...conds);
    const [countRow] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(tournaments)
      .innerJoin(events, eq(tournaments.eventId, events.id))
      .where(where);
    const items = await this.db
      .select({
        id: tournaments.id,
        eventId: tournaments.eventId,
        title: events.title,
        createdAt: tournaments.createdAt,
      })
      .from(tournaments)
      .innerJoin(events, eq(tournaments.eventId, events.id))
      .where(where)
      .orderBy(asc(tournaments.createdAt), asc(tournaments.id))
      .limit(limit);
    return { total: countRow?.n ?? 0, items };
  }
}
