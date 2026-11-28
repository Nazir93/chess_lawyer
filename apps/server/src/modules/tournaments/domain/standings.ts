import type { GameResultCode } from "./result-validation.js";

export type StandingGame = {
  roundNo: number | null;
  whiteMemberId: string | null;
  blackMemberId: string | null;
  result: GameResultCode;
};

export type StandingRow = {
  memberId: string;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  tiebreakScores: number[];
  place: number;
};

function scoreFor(
  memberId: string,
  game: StandingGame,
): { points: number; wins: number; draws: number; losses: number } | null {
  const isWhite = game.whiteMemberId === memberId;
  const isBlack = game.blackMemberId === memberId;
  if (!isWhite && !isBlack) return null;

  if (game.result === "bye") {
    if (!isWhite) return null;
    return { points: 1, wins: 1, draws: 0, losses: 0 };
  }
  if (game.result === "draw") {
    return { points: 0.5, wins: 0, draws: 1, losses: 0 };
  }
  if (game.result === "white_win" || game.result === "forfeit_black") {
    return isWhite
      ? { points: 1, wins: 1, draws: 0, losses: 0 }
      : { points: 0, wins: 0, draws: 0, losses: 1 };
  }
  if (game.result === "black_win" || game.result === "forfeit_white") {
    return isBlack
      ? { points: 1, wins: 1, draws: 0, losses: 0 }
      : { points: 0, wins: 0, draws: 0, losses: 1 };
  }
  return null;
}

function opponentId(memberId: string, game: StandingGame): string | null {
  if (game.whiteMemberId === memberId) return game.blackMemberId;
  if (game.blackMemberId === memberId) return game.whiteMemberId;
  return null;
}

function directEncounter(a: string, b: string, games: StandingGame[]): number {
  let score = 0;
  for (const g of games) {
    const involving =
      (g.whiteMemberId === a && g.blackMemberId === b) ||
      (g.whiteMemberId === b && g.blackMemberId === a);
    if (!involving) continue;
    const s = scoreFor(a, g);
    if (s) score += s.points;
  }
  return score;
}

/**
 * Q29 standings. Tiebreak order:
 * swiss: Buchholz cut-1, Buchholz, wins, direct encounter
 * round_robin: Sonneborn-Berger, direct, wins
 * free_play: none
 */
export function computeStandings(input: {
  system: "swiss" | "round_robin" | "free_play";
  memberIds: string[];
  games: StandingGame[];
}): StandingRow[] {
  const points = new Map<string, number>();
  const wins = new Map<string, number>();
  const draws = new Map<string, number>();
  const losses = new Map<string, number>();
  for (const id of input.memberIds) {
    points.set(id, 0);
    wins.set(id, 0);
    draws.set(id, 0);
    losses.set(id, 0);
  }

  for (const g of input.games) {
    for (const id of input.memberIds) {
      const s = scoreFor(id, g);
      if (!s) continue;
      points.set(id, (points.get(id) ?? 0) + s.points);
      wins.set(id, (wins.get(id) ?? 0) + s.wins);
      draws.set(id, (draws.get(id) ?? 0) + s.draws);
      losses.set(id, (losses.get(id) ?? 0) + s.losses);
    }
  }

  const buchholz = new Map<string, number>();
  const buchholzCut1 = new Map<string, number>();
  const sonneborn = new Map<string, number>();

  for (const id of input.memberIds) {
    const oppScores: number[] = [];
    let sb = 0;
    for (const g of input.games) {
      const opp = opponentId(id, g);
      if (!opp) continue;
      const oppPts = points.get(opp) ?? 0;
      oppScores.push(oppPts);
      const s = scoreFor(id, g);
      if (s) sb += s.points * oppPts;
    }
    const full = oppScores.reduce((a, b) => a + b, 0);
    buchholz.set(id, full);
    const sorted = [...oppScores].sort((a, b) => a - b);
    const cut = sorted.length > 0 ? sorted.slice(1).reduce((a, b) => a + b, 0) : 0;
    buchholzCut1.set(id, cut);
    sonneborn.set(id, sb);
  }

  const rows: StandingRow[] = input.memberIds.map((memberId) => {
    const tiebreakScores =
      input.system === "swiss"
        ? [
            buchholzCut1.get(memberId) ?? 0,
            buchholz.get(memberId) ?? 0,
            wins.get(memberId) ?? 0,
          ]
        : input.system === "round_robin"
          ? [sonneborn.get(memberId) ?? 0, wins.get(memberId) ?? 0]
          : [];
    return {
      memberId,
      points: points.get(memberId) ?? 0,
      wins: wins.get(memberId) ?? 0,
      draws: draws.get(memberId) ?? 0,
      losses: losses.get(memberId) ?? 0,
      tiebreakScores,
      place: 0,
    };
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const len = Math.max(a.tiebreakScores.length, b.tiebreakScores.length);
    for (let i = 0; i < len; i += 1) {
      const av = a.tiebreakScores[i] ?? 0;
      const bv = b.tiebreakScores[i] ?? 0;
      if (bv !== av) return bv - av;
    }
    if (input.system !== "free_play") {
      const de = directEncounter(a.memberId, b.memberId, input.games);
      const ed = directEncounter(b.memberId, a.memberId, input.games);
      if (de !== ed) return ed - de;
    }
    return a.memberId.localeCompare(b.memberId);
  });

  rows.forEach((row, i) => {
    if (
      i > 0 &&
      row.points === rows[i - 1]!.points &&
      row.tiebreakScores.every((v, j) => v === rows[i - 1]!.tiebreakScores[j]) &&
      directEncounter(row.memberId, rows[i - 1]!.memberId, input.games) ===
        directEncounter(rows[i - 1]!.memberId, row.memberId, input.games)
    ) {
      row.place = rows[i - 1]!.place;
    } else {
      row.place = i + 1;
    }
  });

  return rows;
}
