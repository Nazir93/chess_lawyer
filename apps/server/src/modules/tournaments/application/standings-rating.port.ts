/** DI token: batch current LCC ratings without tournaments importing rating. Spec 0051/0053/0062. */
export const STANDINGS_RATING_PORT = Symbol("STANDINGS_RATING_PORT");

export type StandingsLedgerRow = {
  delta: number;
  oldRating: number;
};

export type StandingsRatingPort = {
  listCurrentByMemberIds(memberIds: string[]): Promise<Map<string, number>>;
  /** Deltas for this tournament's latest ledger run; empty map when no run. Spec 0053. */
  listDeltasForTournament(
    tournamentId: string,
    memberIds: string[],
  ): Promise<Map<string, number>>;
  /** Ledger oldRating + delta for this tournament's latest run. Spec 0062. */
  listLedgerForTournament(
    tournamentId: string,
    memberIds: string[],
  ): Promise<Map<string, StandingsLedgerRow>>;
};
