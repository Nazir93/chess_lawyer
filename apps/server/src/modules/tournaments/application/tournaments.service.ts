import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { MembershipService } from "../../membership/index.js";
import { isListedInCatalog, ProfileSeedService } from "../../profiles/index.js";
import {
  STANDINGS_RATING_PORT,
  type StandingsRatingPort,
} from "./standings-rating.port.js";
import {
  isRatedGame,
  validateGamesDraft,
  type DraftGame,
  type GameResultCode,
} from "../domain/result-validation.js";
import { computeEveningStats } from "../domain/evening-stats.js";
import { computeStandings } from "../domain/standings.js";
import { TournamentStore } from "../infra/tournament.store.js";
import { parseResultsCsv } from "../domain/csv-import.js";

const DEFAULT_TIEBREAKS: Record<string, string[]> = {
  swiss: ["buchholz_cut1", "buchholz", "wins", "direct"],
  round_robin: ["sonneborn_berger", "direct", "wins"],
  free_play: [],
};

const HIDDEN_STANDINGS_LABEL = "Скрытый участник";

@Injectable()
export class TournamentsService {
  constructor(
    private readonly store: TournamentStore,
    private readonly matrix: MatrixPolicy,
    private readonly audit: AuditWriter,
    private readonly memberships: MembershipService,
    private readonly profiles: ProfileSeedService,
    @Optional()
    @Inject(STANDINGS_RATING_PORT)
    private readonly standingsRating: StandingsRatingPort | null = null,
  ) {}

  async getAdminDetail(user: AuthUser, eventId: string) {
    this.assertSubmit(user, eventId);
    return this.loadBundle(eventId, true);
  }

  /** Public read for rating module (rated current games + meta). */
  async getRatedSnapshot(tournamentId: string) {
    const tournament = await this.store.findById(tournamentId);
    if (!tournament) return null;
    const games = await this.store.listCurrentGames(tournamentId);
    return {
      tournament: {
        id: tournament.id,
        eventId: tournament.eventId,
        ratingPolicy: tournament.ratingPolicy,
        status: tournament.status,
        publishedAt: tournament.publishedAt,
      },
      games: games
        .filter((g) => g.isRated)
        .filter((g) => g.whiteMemberId && g.blackMemberId)
        .map((g) => ({
          whiteMemberId: g.whiteMemberId!,
          blackMemberId: g.blackMemberId!,
          result: g.result,
        })),
    };
  }

  async listPublishedTournamentIdsChronological(): Promise<string[]> {
    return this.store.listPublishedIdsByPublishedAt();
  }

  /**
   * Member tournament/game history for S13. Caps keep standings recompute cheap.
   * viewer=null skips opponent privacy (summary counts only).
   */
  async memberPlayStats(memberId: string): Promise<{
    wins: number;
    draws: number;
    losses: number;
    tournamentsCount: number;
  }> {
    const games = await this.store.listRatedPlayGamesForMember(memberId);
    let wins = 0;
    let draws = 0;
    let losses = 0;
    const tournaments = new Set<string>();
    for (const g of games) {
      tournaments.add(g.tournamentId);
      const asWhite = g.whiteMemberId === memberId;
      if (g.result === "draw") draws += 1;
      else if (g.result === "white_win") {
        if (asWhite) wins += 1;
        else losses += 1;
      } else if (g.result === "black_win") {
        if (asWhite) losses += 1;
        else wins += 1;
      }
    }
    return {
      wins,
      draws,
      losses,
      tournamentsCount: tournaments.size,
    };
  }

  async countRatedTournamentsForMembers(
    memberIds: string[],
  ): Promise<Map<string, number>> {
    return this.store.countRatedTournamentsForMembers(memberIds);
  }

  async listMemberHistory(input: {
    memberId: string;
    viewer: AuthUser | null;
    maxTournaments: number;
    maxGames: number;
  }): Promise<{
    tournaments: Array<{
      eventId: string;
      tournamentId: string;
      title: string;
      startAt: string;
      ratingPolicy: "rated" | "unrated";
      place: number | null;
      points: number | null;
      ratingDelta: null;
    }>;
    games: Array<{
      tournamentId: string;
      eventId: string;
      roundNo: number | null;
      boardNo: number | null;
      color: "white" | "black";
      result: "win" | "draw" | "loss";
      timeControl: string;
      opponentLabel: string;
      opponentUserId: string | null;
    }>;
  }> {
    const ids = await this.store.listPublishedIdsByPublishedAt();
    const tournamentsOut = [];
    const gamesOut = [];
    const admin =
      input.viewer != null &&
      input.viewer.principal.roles.some(
        (r) =>
          r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
      );

    for (let i = ids.length - 1; i >= 0; i -= 1) {
      if (tournamentsOut.length >= input.maxTournaments) break;
      const tournamentId = ids[i]!;
      const tournament = await this.store.findById(tournamentId);
      if (!tournament) continue;
      const eventRow = await this.store.findEventTitleStart(tournament.eventId);
      const games = await this.store.listCurrentGames(tournamentId);
      const played = games.some(
        (g) => g.whiteMemberId === input.memberId || g.blackMemberId === input.memberId,
      );
      if (!played) continue;

      const memberIds = [
        ...new Set(
          games.flatMap((g) =>
            [g.whiteMemberId, g.blackMemberId].filter((id): id is string =>
              Boolean(id),
            ),
          ),
        ),
      ];
      const standingsRaw = computeStandings({
        system: tournament.system,
        memberIds,
        games: games.map((g) => ({
          roundNo: g.roundNo,
          whiteMemberId: g.whiteMemberId,
          blackMemberId: g.blackMemberId,
          result: g.result as GameResultCode,
        })),
      });
      const mine = standingsRaw.find((s) => s.memberId === input.memberId);
      tournamentsOut.push({
        eventId: tournament.eventId,
        tournamentId,
        title: eventRow?.title ?? "Турнир",
        startAt: (eventRow?.startAt ?? new Date()).toISOString(),
        ratingPolicy: tournament.ratingPolicy as "rated" | "unrated",
        place: mine?.place ?? null,
        points: mine?.points ?? null,
        ratingDelta: null as null,
      });

      const labels = await this.store.membershipLabels(memberIds);
      const userIds = [...labels.values()].map((v) => v.userId);
      const names = await this.profiles.getDisplayNames(userIds);
      const flags = await this.profiles.getVisibilityFlags(userIds);

      for (const g of games) {
        if (gamesOut.length >= input.maxGames) break;
        if (!g.isRated) continue;
        if (
          g.result === "forfeit_white" ||
          g.result === "forfeit_black" ||
          g.result === "bye"
        ) {
          continue;
        }
        const asWhite = g.whiteMemberId === input.memberId;
        const asBlack = g.blackMemberId === input.memberId;
        if (!asWhite && !asBlack) continue;
        const color = asWhite ? ("white" as const) : ("black" as const);
        const opponentId = asWhite ? g.blackMemberId : g.whiteMemberId;
        let result: "win" | "draw" | "loss" = "draw";
        if (g.result === "draw") result = "draw";
        else if (g.result === "white_win") result = asWhite ? "win" : "loss";
        else if (g.result === "black_win") result = asBlack ? "win" : "loss";

        let opponentLabel = "Скрытый участник";
        let opponentUserId: string | null = null;
        if (opponentId) {
          const lab = labels.get(opponentId);
          if (lab) {
            const visible = admin || isListedInCatalog(flags.get(lab.userId));
            if (visible) {
              opponentLabel = names.get(lab.userId)?.trim() || lab.number;
              opponentUserId = lab.userId;
            }
          }
        }

        gamesOut.push({
          tournamentId,
          eventId: tournament.eventId,
          roundNo: g.roundNo,
          boardNo: g.boardNo,
          color,
          result,
          timeControl: tournament.timeControl,
          opponentLabel,
          opponentUserId,
        });
      }
    }

    return { tournaments: tournamentsOut, games: gamesOut };
  }

  async getLatestPublishedTop3(): Promise<{
    eventId: string;
    title: string;
    startAt: string;
    top: Array<{ place: number; displayName: string; points: number }>;
  } | null> {
    const ids = await this.store.listPublishedIdsByPublishedAt();
    if (ids.length === 0) return null;
    const tournamentId = ids[ids.length - 1]!;
    const tournament = await this.store.findById(tournamentId);
    if (!tournament) return null;
    const eventRow = await this.store.findEventTitleStart(tournament.eventId);
    const byEvent = await this.getPublishedTop3ByEventIds([tournament.eventId]);
    const top = byEvent.get(tournament.eventId) ?? [];
    return {
      eventId: tournament.eventId,
      title: eventRow?.title ?? "Турнир",
      startAt: (eventRow?.startAt ?? new Date()).toISOString(),
      top,
    };
  }

  /**
   * Batch podium for past list cards (spec 0050).
   * Only published/corrected tournaments; catalog-masked names.
   */
  async getPublishedTop3ByEventIds(
    eventIds: string[],
  ): Promise<
    Map<string, Array<{ place: number; displayName: string; points: number }>>
  > {
    const out = new Map<
      string,
      Array<{ place: number; displayName: string; points: number }>
    >();
    if (eventIds.length === 0) return out;

    const published = await this.store.listPublishedByEventIds(eventIds);
    if (published.length === 0) return out;

    const tournamentIds = published.map((t) => t.id);
    const allGames = await this.store.listCurrentGamesForTournaments(tournamentIds);
    const gamesByTournament = new Map<string, typeof allGames>();
    for (const g of allGames) {
      const list = gamesByTournament.get(g.tournamentId) ?? [];
      list.push(g);
      gamesByTournament.set(g.tournamentId, list);
    }

    const memberIds = [
      ...new Set(
        allGames.flatMap((g) =>
          [g.whiteMemberId, g.blackMemberId].filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const labels = await this.store.membershipLabels(memberIds);
    const userIds = [...labels.values()].map((v) => v.userId);
    const names = await this.profiles.getDisplayNames(userIds);
    const flags = await this.profiles.getVisibilityFlags(userIds);
    const HIDDEN = "Скрытый участник";

    for (const tournament of published) {
      const games = gamesByTournament.get(tournament.id) ?? [];
      const tMemberIds = [
        ...new Set(
          games.flatMap((g) =>
            [g.whiteMemberId, g.blackMemberId].filter((id): id is string =>
              Boolean(id),
            ),
          ),
        ),
      ];
      const standingsRaw = computeStandings({
        system: tournament.system,
        memberIds: tMemberIds,
        games: games.map((g) => ({
          roundNo: g.roundNo,
          whiteMemberId: g.whiteMemberId,
          blackMemberId: g.blackMemberId,
          result: g.result as GameResultCode,
        })),
      });
      const top = standingsRaw.slice(0, 3).map((row) => {
        const lab = labels.get(row.memberId);
        const visible = lab ? isListedInCatalog(flags.get(lab.userId)) : false;
        return {
          place: row.place,
          displayName: lab
            ? visible
              ? names.get(lab.userId)?.trim() || lab.number
              : HIDDEN
            : HIDDEN,
          points: row.points,
        };
      });
      out.set(tournament.eventId, top);
    }
    return out;
  }

  async getStandings(eventId: string) {
    const bundle = await this.loadBundle(eventId, true);
    if (
      bundle.tournament.status !== "published" &&
      bundle.tournament.status !== "corrected"
    ) {
      throw new NotFoundException({
        code: "standings_not_published",
        message: "Standings available after publish",
      });
    }
    const memberIds = bundle.standings.map((row) => row.memberId);
    const prior = await this.store.countOtherPublishedTournamentsForMembers(
      memberIds,
      bundle.tournament.id,
    );
    const firstTimers = memberIds.filter((id) => (prior.get(id) ?? 0) === 0).length;
    const eveningStats = computeEveningStats({
      played: bundle.standings.length,
      firstTimers,
      games: (bundle.games ?? []).map((g) => ({
        result: g.result as GameResultCode,
      })),
    });
    const standings = await this.enrichMemberStandings(
      bundle.tournament.id,
      bundle.tournament.ratingPolicy,
      bundle.standings,
    );
    return {
      eventId,
      tournamentId: bundle.tournament.id,
      system: bundle.tournament.system,
      status: bundle.tournament.status,
      standings,
      eveningStats,
    };
  }

  /** Catalog mask + LCC rating/Δ + avatar for member standings (spec 0051/0053). */
  private async enrichMemberStandings(
    tournamentId: string,
    ratingPolicy: string,
    rows: Array<{
      memberId: string;
      points: number;
      wins: number;
      draws: number;
      losses: number;
      tiebreakScores: number[];
      place: number;
      displayName?: string;
      membershipNumber?: string;
    }>,
  ) {
    if (rows.length === 0) return rows;
    const memberIds = rows.map((r) => r.memberId);
    const labels = await this.store.membershipLabels(memberIds);
    const userIds = [...labels.values()].map((v) => v.userId);
    const emptyRatings = Promise.resolve(new Map<string, number>());
    const emptyLedger = Promise.resolve(
      new Map<string, { delta: number; oldRating: number }>(),
    );
    const includeLedger = ratingPolicy === "rated" && Boolean(this.standingsRating);
    const [names, flags, avatars, ratings, ledger] = await Promise.all([
      this.profiles.getDisplayNames(userIds),
      this.profiles.getVisibilityFlags(userIds),
      this.profiles.getAvatarFileIds(userIds),
      this.standingsRating
        ? this.standingsRating.listCurrentByMemberIds(memberIds)
        : emptyRatings,
      includeLedger
        ? this.standingsRating!.listLedgerForTournament(tournamentId, memberIds)
        : emptyLedger,
    ]);
    return rows.map((row) => {
      const lab = labels.get(row.memberId);
      const visible = lab ? isListedInCatalog(flags.get(lab.userId)) : false;
      const displayName = lab
        ? visible
          ? names.get(lab.userId)?.trim() || lab.number
          : HIDDEN_STANDINGS_LABEL
        : HIDDEN_STANDINGS_LABEL;
      const avatarFileId = lab ? avatars.get(lab.userId) : undefined;
      const rating = ratings.get(row.memberId);
      const ledgerRow = ledger.get(row.memberId);
      return {
        ...row,
        membershipNumber: visible ? (lab?.number ?? row.membershipNumber) : undefined,
        displayName,
        rating: rating ?? null,
        ratingDelta: ledgerRow?.delta ?? null,
        preEventRating: ledgerRow?.oldRating ?? null,
        avatarUrl: visible && avatarFileId ? `/v1/files/${avatarFileId}/content` : null,
      };
    });
  }

  async putGames(user: AuthUser, eventId: string, games: DraftGame[]) {
    this.assertSubmit(user, eventId);
    const { tournament, event, allowed } = await this.requireEditable(eventId);
    const issues = validateGamesDraft({
      system: tournament.system,
      rounds: tournament.rounds,
      allowedMemberIds: allowed,
      freePlayAfter: event.freePlayAfter,
      games,
    });
    if (issues.length > 0) {
      throw new BadRequestException({
        code: "tournament_validation_failed",
        message: "Validation failed",
        issues,
      });
    }
    await this.store.replaceDraftGames(
      tournament.id,
      user.id,
      games.map((g) => ({
        roundNo: g.roundNo,
        boardNo: g.boardNo ?? null,
        whiteMemberId: g.whiteMemberId,
        blackMemberId: g.blackMemberId,
        result: g.result,
        isRated: isRatedGame({
          ratingPolicy: tournament.ratingPolicy,
          system: tournament.system,
          roundNo: g.roundNo,
          freePlayAfter: event.freePlayAfter,
          result: g.result,
        }),
      })),
    );
    if (tournament.status === "published" || tournament.status === "corrected") {
      await this.store.setStatus(tournament.id, "draft");
    }
    return this.loadBundle(eventId, true);
  }

  async importCsv(user: AuthUser, eventId: string, csvText: string) {
    const parsed = parseResultsCsv(csvText);
    if (parsed.errors.length > 0) {
      throw new BadRequestException({
        code: "tournament_csv_invalid",
        message: "CSV parse failed",
        issues: parsed.errors,
      });
    }
    const resolved: DraftGame[] = [];
    for (const row of parsed.rows) {
      const white = row.whiteNumber
        ? await this.memberships.findActiveByNumber(row.whiteNumber)
        : null;
      const black = row.blackNumber
        ? await this.memberships.findActiveByNumber(row.blackNumber)
        : null;
      if (row.whiteNumber && !white) {
        throw new BadRequestException({
          code: "tournament_csv_unknown_white",
          message: `Unknown white ${row.whiteNumber}`,
        });
      }
      if (row.blackNumber && !black) {
        throw new BadRequestException({
          code: "tournament_csv_unknown_black",
          message: `Unknown black ${row.blackNumber}`,
        });
      }
      resolved.push({
        roundNo: row.roundNo,
        boardNo: row.boardNo,
        whiteMemberId: white?.id ?? null,
        blackMemberId: black?.id ?? null,
        result: row.result,
      });
    }
    return this.putGames(user, eventId, resolved);
  }

  async validate(user: AuthUser, eventId: string) {
    this.assertSubmit(user, eventId);
    const { tournament, event, allowed, games } = await this.requireBundle(eventId);
    const issues = validateGamesDraft({
      system: tournament.system,
      rounds: tournament.rounds,
      allowedMemberIds: allowed,
      freePlayAfter: event.freePlayAfter,
      games: games.map((g) => ({
        roundNo: g.roundNo,
        boardNo: g.boardNo,
        whiteMemberId: g.whiteMemberId,
        blackMemberId: g.blackMemberId,
        result: g.result as GameResultCode,
      })),
    });
    return { ok: issues.length === 0, issues };
  }

  async submit(user: AuthUser, eventId: string) {
    this.assertSubmit(user, eventId);
    const check = await this.validate(user, eventId);
    if (!check.ok) {
      throw new BadRequestException({
        code: "tournament_validation_failed",
        message: "Validation failed",
        issues: check.issues,
      });
    }
    const tournament = await this.store.findByEventId(eventId);
    if (!tournament) throw this.notFound();
    if (tournament.status !== "draft" && tournament.status !== "corrected") {
      throw new BadRequestException({
        code: "tournament_bad_status",
        message: "Only draft/corrected can be submitted",
      });
    }
    await this.store.setStatus(tournament.id, "submitted");
    await this.audit.write({
      actorId: user.id,
      action: AuditActions.TOURNAMENT_SUBMIT,
      entityType: "tournaments",
      entityId: tournament.id,
      metadata: { eventId },
    });
    return this.loadBundle(eventId, true);
  }

  async publish(user: AuthUser, eventId: string) {
    if (!this.matrix.tournamentsPublish(user)) {
      throw new ForbiddenException({ code: "forbidden" });
    }
    const check = await this.validate(user, eventId);
    if (!check.ok) {
      throw new BadRequestException({
        code: "tournament_validation_failed",
        message: "Validation failed",
        issues: check.issues,
      });
    }
    const tournament = await this.store.findByEventId(eventId);
    if (!tournament) throw this.notFound();
    if (tournament.status !== "submitted" && tournament.status !== "corrected") {
      throw new BadRequestException({
        code: "tournament_bad_status",
        message: "Submit before publish",
      });
    }
    await this.store.setStatus(tournament.id, "published", {
      publishedBy: user.id,
      outbox: {
        topic: "tournament.published",
        payload: {
          tournamentId: tournament.id,
          eventId,
          ratingPolicy: tournament.ratingPolicy,
        },
      },
    });
    await this.audit.write({
      actorId: user.id,
      action: AuditActions.TOURNAMENT_PUBLISH,
      entityType: "tournaments",
      entityId: tournament.id,
      metadata: { eventId },
    });
    return this.loadBundle(eventId, true);
  }

  private assertSubmit(user: AuthUser, eventId: string) {
    if (!this.matrix.tournamentsSubmitResults(user, eventId)) {
      throw new ForbiddenException({ code: "forbidden" });
    }
  }

  private notFound() {
    return new NotFoundException({
      code: "tournament_not_found",
      message: "Tournament not found for event",
    });
  }

  async listSubmittedForDashboard(eventIds: string[] | null, limit: number) {
    const { total, items } = await this.store.listSubmittedForDashboard(
      eventIds,
      limit,
    );
    return {
      total,
      items: items.map((r) => ({
        id: r.id,
        eventId: r.eventId,
        title: r.title,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async listDraftDueForDashboard(eventIds: string[] | null, now: Date, limit: number) {
    const { total, items } = await this.store.listDraftDueForDashboard(
      eventIds,
      now,
      limit,
    );
    return {
      total,
      items: items.map((r) => ({
        id: r.id,
        eventId: r.eventId,
        title: r.title,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  private async requireEditable(eventId: string) {
    const bundle = await this.requireBundle(eventId);
    if (
      bundle.tournament.status === "published" ||
      bundle.tournament.status === "submitted"
    ) {
      // allow rewrite while submitted by resetting via putGames
    }
    return bundle;
  }

  private async requireBundle(eventId: string) {
    const tournament = await this.store.findByEventId(eventId);
    if (!tournament) throw this.notFound();
    const event = await this.store.findEventBits(eventId);
    if (!event) throw this.notFound();
    const allowed = new Set(await this.store.listRegisteredMemberIds(eventId));
    const games = await this.store.listCurrentGames(tournament.id);
    return { tournament, event, allowed, games };
  }

  private async loadBundle(eventId: string, includeGames: boolean) {
    const { tournament, event, games } = await this.requireBundle(eventId);
    const memberIds = [
      ...new Set(
        games.flatMap((g) =>
          [g.whiteMemberId, g.blackMemberId].filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const standingsRaw = computeStandings({
      system: tournament.system,
      memberIds,
      games: games.map((g) => ({
        roundNo: g.roundNo,
        whiteMemberId: g.whiteMemberId,
        blackMemberId: g.blackMemberId,
        result: g.result as GameResultCode,
      })),
    });
    const labels = await this.store.membershipLabels(memberIds);
    const names = await this.profiles.getDisplayNames(
      [...labels.values()].map((v) => v.userId),
    );
    const standings = standingsRaw.map((row) => {
      const label = labels.get(row.memberId);
      return {
        ...row,
        membershipNumber: label?.number,
        displayName: label
          ? names.get(label.userId)?.trim() || label.number
          : row.memberId.slice(0, 8),
      };
    });
    return {
      eventId,
      freePlayAfter: event.freePlayAfter,
      tournament: {
        id: tournament.id,
        system: tournament.system,
        timeControl: tournament.timeControl,
        rounds: tournament.rounds,
        ratingPolicy: tournament.ratingPolicy,
        status: tournament.status,
        tiebreaks: (tournament.tiebreaks as string[] | null)?.length
          ? (tournament.tiebreaks as string[])
          : (DEFAULT_TIEBREAKS[tournament.system] ?? []),
        publishedAt: tournament.publishedAt?.toISOString() ?? null,
      },
      games: includeGames
        ? games.map((g) => ({
            id: g.id,
            lineageId: g.lineageId,
            version: g.version,
            roundNo: g.roundNo,
            boardNo: g.boardNo,
            whiteMemberId: g.whiteMemberId,
            blackMemberId: g.blackMemberId,
            result: g.result,
            isRated: g.isRated,
          }))
        : undefined,
      standings,
    };
  }
}
