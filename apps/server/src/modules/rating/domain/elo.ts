export const FORMULA_VERSION = "lcc-elo-v1";
export const START_RATING = 1200;
export const PROVISIONAL_GAMES = 10;
export const K_NEW = 40;
export const K_ESTABLISHED = 20;
export const K_NEW_UNTIL_GAMES = 20;

export type Score = 0 | 0.5 | 1;

export function expectedScore(ra: number, rb: number): number {
  return 1 / (1 + 10 ** ((rb - ra) / 400));
}

export function kFactor(ratedGamesCount: number): number {
  return ratedGamesCount < K_NEW_UNTIL_GAMES ? K_NEW : K_ESTABLISHED;
}

export function rawDelta(input: {
  rating: number;
  opponentRating: number;
  score: Score;
  ratedGamesCount: number;
}): number {
  const e = expectedScore(input.rating, input.opponentRating);
  const k = kFactor(input.ratedGamesCount);
  return k * (input.score - e);
}

export type PlayerState = {
  memberId: string;
  rating: number;
  ratedGamesCount: number;
};

export type RatedGameInput = {
  whiteMemberId: string;
  blackMemberId: string;
  /** White's score: 1 win, 0.5 draw, 0 loss. */
  whiteScore: Score;
};

/**
 * Batch Elo for one tournament: all games use start ratings.
 * Per player: sum raw deltas, then Math.round once.
 * Each rated game increments ratedGamesCount for K of subsequent
 * tournaments only (not mid-batch).
 */
export function applyTournamentBatch(input: {
  players: PlayerState[];
  games: RatedGameInput[];
}): Array<{
  memberId: string;
  oldRating: number;
  delta: number;
  newRating: number;
  gamesPlayed: number;
}> {
  const byId = new Map(input.players.map((p) => [p.memberId, { ...p }]));
  const raw = new Map<string, number>();
  const gamesPlayed = new Map<string, number>();

  for (const g of input.games) {
    const white = byId.get(g.whiteMemberId);
    const black = byId.get(g.blackMemberId);
    if (!white || !black) {
      throw new Error("player_missing_from_batch");
    }
    const dWhite = rawDelta({
      rating: white.rating,
      opponentRating: black.rating,
      score: g.whiteScore,
      ratedGamesCount: white.ratedGamesCount,
    });
    const dBlack = rawDelta({
      rating: black.rating,
      opponentRating: white.rating,
      score: (1 - g.whiteScore) as Score,
      ratedGamesCount: black.ratedGamesCount,
    });
    raw.set(white.memberId, (raw.get(white.memberId) ?? 0) + dWhite);
    raw.set(black.memberId, (raw.get(black.memberId) ?? 0) + dBlack);
    gamesPlayed.set(white.memberId, (gamesPlayed.get(white.memberId) ?? 0) + 1);
    gamesPlayed.set(black.memberId, (gamesPlayed.get(black.memberId) ?? 0) + 1);
  }

  const results = [];
  for (const p of input.players) {
    const sum = raw.get(p.memberId) ?? 0;
    const delta = Math.round(sum);
    results.push({
      memberId: p.memberId,
      oldRating: p.rating,
      delta,
      newRating: p.rating + delta,
      gamesPlayed: gamesPlayed.get(p.memberId) ?? 0,
    });
  }
  return results;
}

export function scoreFromResult(result: string, side: "white" | "black"): Score | null {
  if (result === "forfeit_white" || result === "forfeit_black" || result === "bye") {
    return null;
  }
  if (result === "draw") return 0.5;
  if (result === "white_win") return side === "white" ? 1 : 0;
  if (result === "black_win") return side === "black" ? 1 : 0;
  return null;
}

export function isProvisional(ratedGamesCount: number): boolean {
  return ratedGamesCount < PROVISIONAL_GAMES;
}
