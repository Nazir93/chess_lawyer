import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type {
  MemberRatingSummary,
  MemberTournamentHistoryItem,
  RatingLeaderboardRow,
} from "@lcc/contracts";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { MembershipService } from "../../membership/index.js";
import { isListedInCatalog, ProfileSeedService } from "../../profiles/index.js";
import { TournamentsService } from "../../tournaments/index.js";
import {
  applyTournamentBatch,
  isProvisional,
  scoreFromResult,
  START_RATING,
  type RatedGameInput,
  type Score,
} from "../domain/elo.js";
import { RatingStore } from "../infra/rating.store.js";
import { newId } from "../../../db/uuid.js";

const HIDDEN_LABEL = "Скрытый участник";

@Injectable()
export class RatingService {
  private rebuildChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly store: RatingStore,
    private readonly tournaments: TournamentsService,
    private readonly audit: AuditWriter,
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
  ) {}

  async ensureSeed(memberId: string) {
    return this.store.ensureMember(memberId);
  }

  /** Bulk current ratings for export (empty map entry = no row). */
  async listCurrentByMemberIds(memberIds: string[]): Promise<Map<string, number>> {
    const rows = await this.store.getMembers(memberIds);
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.memberId, row.lccRating);
    }
    return map;
  }

  async getMemberSummary(membershipId: string): Promise<MemberRatingSummary> {
    const row = await this.store.getMemberRow(membershipId);
    const rating = row?.lccRating ?? START_RATING;
    const ratedGamesCount = row?.ratedGamesCount ?? 0;
    const stats = await this.tournaments.memberPlayStats(membershipId);
    const delta = await this.deltaForMember(membershipId);
    return {
      rating,
      provisional: isProvisional(ratedGamesCount),
      delta,
      wins: stats.wins,
      draws: stats.draws,
      losses: stats.losses,
      ratedGamesCount,
      tournamentsCount: stats.tournamentsCount,
    };
  }

  async attachHistoryDeltas(
    membershipId: string,
    tournaments: MemberTournamentHistoryItem[],
  ): Promise<MemberTournamentHistoryItem[]> {
    const out: MemberTournamentHistoryItem[] = [];
    for (const t of tournaments) {
      if (t.ratingPolicy !== "rated") {
        out.push({ ...t, ratingDelta: null });
        continue;
      }
      const runId = await this.store.latestRunForTournament(t.tournamentId);
      const ratingDelta =
        runId == null ? null : await this.store.deltaInRun(membershipId, runId);
      out.push({ ...t, ratingDelta });
    }
    return out;
  }

  async listLeaderboard(input: {
    limit: number;
    cursor: string | null;
    viewerIsAdmin: boolean;
  }): Promise<{ items: RatingLeaderboardRow[]; nextCursor: string | null }> {
    const limit = Math.min(Math.max(input.limit, 1), 100);
    const basics = await this.membership.listActiveBasics();
    const ratingRows = await this.store.getMembers(basics.map((b) => b.id));
    const byId = new Map(ratingRows.map((r) => [r.memberId, r]));
    const names = await this.profiles.getDisplayNames(basics.map((b) => b.userId));
    const flags = await this.profiles.getVisibilityFlags(basics.map((b) => b.userId));
    const avatars = await this.profiles.getAvatarFileIds(basics.map((b) => b.userId));

    type SortRow = {
      membershipId: string;
      userId: string;
      number: string;
      rating: number;
      ratedGamesCount: number;
    };
    const sorted: SortRow[] = basics
      .map((b) => {
        const r = byId.get(b.id);
        return {
          membershipId: b.id,
          userId: b.userId,
          number: b.number,
          rating: r?.lccRating ?? START_RATING,
          ratedGamesCount: r?.ratedGamesCount ?? 0,
        };
      })
      .sort((a, b) => {
        if (b.rating !== a.rating) return b.rating - a.rating;
        if (b.ratedGamesCount !== a.ratedGamesCount) {
          return b.ratedGamesCount - a.ratedGamesCount;
        }
        if (a.number !== b.number) return a.number < b.number ? -1 : 1;
        return a.membershipId < b.membershipId ? -1 : 1;
      });

    let start = 0;
    if (input.cursor) {
      const decoded = decodeLeaderboardCursor(input.cursor);
      if (!decoded) {
        throw new BadRequestException({
          code: "rating_invalid_cursor",
          message: "cursor is invalid",
        });
      }
      const idx = sorted.findIndex((r) => r.membershipId === decoded.membershipId);
      if (idx < 0) {
        throw new BadRequestException({
          code: "rating_invalid_cursor",
          message: "cursor refers to an unknown member",
        });
      }
      start = idx + 1;
    }
    const page = sorted.slice(start, start + limit + 1);
    const slice = page.slice(0, limit);
    const pageIds = slice.map((m) => m.membershipId);
    const tournamentCounts =
      await this.tournaments.countRatedTournamentsForMembers(pageIds);
    const deltas = await this.deltasForMembers(pageIds);
    const items: RatingLeaderboardRow[] = [];
    for (let i = 0; i < slice.length; i += 1) {
      const m = slice[i]!;
      const catalogVisible = isListedInCatalog(flags.get(m.userId));
      const showReal = input.viewerIsAdmin || catalogVisible;
      const avatarFileId = avatars.get(m.userId) ?? null;
      items.push({
        rank: start + i + 1,
        membershipId: m.membershipId,
        userId: m.userId,
        displayName: showReal ? names.get(m.userId)?.trim() || m.number : HIDDEN_LABEL,
        avatarUrl:
          showReal && avatarFileId ? `/v1/files/${avatarFileId}/content` : null,
        rating: m.rating,
        delta: deltas.get(m.membershipId) ?? null,
        provisional: isProvisional(m.ratedGamesCount),
        tournamentsCount: tournamentCounts.get(m.membershipId) ?? 0,
        ratedGamesCount: m.ratedGamesCount,
        catalogVisible,
      });
    }
    const last = slice[slice.length - 1];
    const nextCursor =
      page.length > limit && last ? encodeLeaderboardCursor(last) : null;
    return { items, nextCursor };
  }

  /** Q30: Δ from latest rated tournament run that still has this member. */
  async deltaForMember(membershipId: string): Promise<number | null> {
    const map = await this.deltasForMembers([membershipId]);
    return map.get(membershipId) ?? null;
  }

  private async deltasForMembers(
    membershipIds: string[],
  ): Promise<Map<string, number | null>> {
    const out = new Map<string, number | null>();
    for (const id of membershipIds) out.set(id, null);
    if (membershipIds.length === 0) return out;
    const ids = await this.tournaments.listPublishedTournamentIdsChronological();
    const remaining = new Set(membershipIds);
    for (let i = ids.length - 1; i >= 0 && remaining.size > 0; i -= 1) {
      const tournamentId = ids[i]!;
      const snap = await this.tournaments.getRatedSnapshot(tournamentId);
      if (!snap || snap.tournament.ratingPolicy !== "rated") continue;
      const runId = await this.store.latestRunForTournament(tournamentId);
      if (!runId) continue;
      const batch = await this.store.deltasInRun([...remaining], runId);
      for (const [mid, delta] of batch) {
        if (!remaining.has(mid)) continue;
        out.set(mid, delta);
        remaining.delete(mid);
      }
    }
    return out;
  }

  async onTournamentPublished(tournamentId: string) {
    const existing = await this.store.latestRunForTournament(tournamentId);
    if (existing) {
      await this.rebuildAll();
      return;
    }
    await this.applyTournament(tournamentId);
  }

  async onTournamentCorrected(_tournamentId: string) {
    await this.rebuildAll();
  }

  async recalculate(tournamentId: string, actorId: string) {
    const snap = await this.tournaments.getRatedSnapshot(tournamentId);
    if (!snap) {
      throw new NotFoundException({
        code: "tournament_not_found",
        message: "Tournament not found",
      });
    }
    if (snap.tournament.ratingPolicy !== "rated") {
      throw new BadRequestException({
        code: "tournament_unrated",
        message: "Tournament is not rated",
      });
    }
    if (
      snap.tournament.status !== "published" &&
      snap.tournament.status !== "corrected"
    ) {
      throw new BadRequestException({
        code: "tournament_not_published",
        message: "Tournament must be published",
      });
    }
    await this.rebuildFrom(tournamentId);
    await this.audit.write({
      actorId,
      action: AuditActions.RATING_RECALCULATE,
      entityType: "tournaments",
      entityId: tournamentId,
      metadata: { formula: "lcc-elo-v1", mode: "from_tournament" },
    });
    return { ok: true as const, tournamentId };
  }

  async listLedger(input: { memberId?: string; limit?: number }) {
    const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
    const rows = await this.store.listLedger({
      memberId: input.memberId,
      limit,
    });
    return {
      items: rows.map((r) => ({
        id: r.id,
        memberId: r.memberId,
        tournamentId: r.tournamentId,
        calculationRunId: r.calculationRunId,
        oldRating: r.oldRating,
        delta: r.delta,
        newRating: r.newRating,
        calculatedAt: r.calculatedAt.toISOString(),
        formulaVersion: r.formulaVersion,
      })),
    };
  }

  private async rebuildAll() {
    return this.withRebuildLock(async () => {
      const ids = await this.tournaments.listPublishedTournamentIdsChronological();
      await this.replayPublished(ids);
    });
  }

  private async rebuildFrom(tournamentId: string) {
    return this.withRebuildLock(async () => {
      const ids = await this.tournaments.listPublishedTournamentIdsChronological();
      const start = ids.indexOf(tournamentId);
      if (start < 0) {
        throw new BadRequestException({
          code: "tournament_not_in_published",
          message: "Tournament is not in published chronology",
        });
      }
      const before = ids.slice(0, start);
      const from = ids.slice(start);
      await this.store.resetAllMembersToStart();
      await this.replayPublished(before, { skipEnsure: true });
      await this.replayPublished(from, { skipEnsure: true });
    });
  }

  private async replayPublished(ids: string[], opts?: { skipEnsure?: boolean }) {
    const snaps = [];
    for (const id of ids) {
      const snap = await this.tournaments.getRatedSnapshot(id);
      if (!snap || snap.tournament.ratingPolicy !== "rated") continue;
      snaps.push(snap);
    }
    if (!opts?.skipEnsure) {
      await this.store.resetAllMembersToStart();
    }
    for (const snap of snaps) {
      await this.applyTournament(snap.tournament.id, snap);
    }
  }

  private async withRebuildLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.rebuildChain.then(fn, fn);
    this.rebuildChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async applyTournament(
    tournamentId: string,
    prefetched?: NonNullable<
      Awaited<ReturnType<TournamentsService["getRatedSnapshot"]>>
    >,
  ) {
    const snap = prefetched ?? (await this.tournaments.getRatedSnapshot(tournamentId));
    if (!snap) {
      return { skipped: true as const, reason: "missing" as const };
    }
    if (snap.tournament.ratingPolicy !== "rated") {
      return { skipped: true as const, reason: "unrated" as const };
    }
    if (
      snap.tournament.status !== "published" &&
      snap.tournament.status !== "corrected"
    ) {
      return { skipped: true as const, reason: "not_published" as const };
    }

    const games: RatedGameInput[] = [];
    for (const g of snap.games) {
      const whiteScore = scoreFromResult(g.result, "white");
      if (whiteScore == null) continue;
      games.push({
        whiteMemberId: g.whiteMemberId,
        blackMemberId: g.blackMemberId,
        whiteScore: whiteScore as Score,
      });
    }
    if (games.length === 0) {
      return { skipped: true as const, reason: "no_games" as const };
    }

    const memberIds = [
      ...new Set(games.flatMap((g) => [g.whiteMemberId, g.blackMemberId])),
    ];
    const ratings = await this.store.getMembers(memberIds);
    const byId = new Map(ratings.map((r) => [r.memberId, r]));
    const results = applyTournamentBatch({
      players: memberIds.map((id) => {
        const row = byId.get(id)!;
        return {
          memberId: id,
          rating: row.lccRating,
          ratedGamesCount: row.ratedGamesCount,
        };
      }),
      games,
    });

    const calculationRunId = newId();
    await this.store.applyRun({
      tournamentId,
      calculationRunId,
      entries: results.filter((r) => r.gamesPlayed > 0),
    });
    return { skipped: false as const, calculationRunId };
  }
}

function encodeLeaderboardCursor(row: {
  rating: number;
  ratedGamesCount: number;
  number: string;
  membershipId: string;
}): string {
  const payload = JSON.stringify({
    r: row.rating,
    g: row.ratedGamesCount,
    n: row.number,
    id: row.membershipId,
  });
  return Buffer.from(payload, "utf8").toString("base64url");
}

function decodeLeaderboardCursor(cursor: string): { membershipId: string } | null {
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as { id?: unknown };
    if (typeof parsed.id !== "string" || !parsed.id) return null;
    return { membershipId: parsed.id };
  } catch {
    return null;
  }
}
