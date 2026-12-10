import { Injectable } from "@nestjs/common";
import { isProvisional } from "../domain/elo.js";
import { RatingStore } from "../infra/rating.store.js";

/**
 * Read-only batch ratings. No tournaments dependency, so Home can bind
 * STANDINGS_RATING_PORT without a Nest cycle with RatingService. Spec 0051/0053.
 */
@Injectable()
export class RatingReadService {
  constructor(private readonly store: RatingStore) {}

  /** Bulk current ratings (empty map entry = no row). */
  async listCurrentByMemberIds(memberIds: string[]): Promise<Map<string, number>> {
    const rows = await this.store.getMembers(memberIds);
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.memberId, row.lccRating);
    }
    return map;
  }

  /** Rating + provisional flag for S09 no-show rows (Q04). */
  async listCurrentChromeByMemberIds(
    memberIds: string[],
  ): Promise<Map<string, { rating: number; provisional: boolean }>> {
    const rows = await this.store.getMembers(memberIds);
    const map = new Map<string, { rating: number; provisional: boolean }>();
    for (const row of rows) {
      map.set(row.memberId, {
        rating: row.lccRating,
        provisional: isProvisional(row.ratedGamesCount),
      });
    }
    return map;
  }

  /** Deltas from the latest calculation run for this tournament. */
  async listDeltasForTournament(
    tournamentId: string,
    memberIds: string[],
  ): Promise<Map<string, number>> {
    const ledger = await this.listLedgerForTournament(tournamentId, memberIds);
    const out = new Map<string, number>();
    for (const [memberId, row] of ledger) {
      out.set(memberId, row.delta);
    }
    return out;
  }

  /** oldRating + delta from the latest calculation run (spec 0062). */
  async listLedgerForTournament(
    tournamentId: string,
    memberIds: string[],
  ): Promise<Map<string, { delta: number; oldRating: number }>> {
    if (memberIds.length === 0) return new Map();
    const runId = await this.store.latestRunForTournament(tournamentId);
    if (!runId) return new Map();
    return this.store.ledgerInRun(memberIds, runId);
  }
}
