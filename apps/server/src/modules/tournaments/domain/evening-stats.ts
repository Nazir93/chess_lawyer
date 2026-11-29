import type { GameResultCode } from "./result-validation.js";

export type EveningStatGame = {
  result: GameResultCode;
};

export type EveningStats = {
  played: number;
  firstTimers: number;
  games: number;
  whitePoints: number;
  blackPoints: number;
};

function colorPoints(result: GameResultCode): {
  white: number;
  black: number;
} | null {
  switch (result) {
    case "white_win":
    case "forfeit_black":
      return { white: 1, black: 0 };
    case "black_win":
    case "forfeit_white":
      return { white: 0, black: 1 };
    case "draw":
      return { white: 0.5, black: 0.5 };
    case "bye":
      return null;
    default:
      return null;
  }
}

export function computeEveningStats(input: {
  played: number;
  firstTimers: number;
  games: EveningStatGame[];
}): EveningStats {
  let gamesCount = 0;
  let whitePoints = 0;
  let blackPoints = 0;
  for (const game of input.games) {
    const pts = colorPoints(game.result);
    if (!pts) continue;
    gamesCount += 1;
    whitePoints += pts.white;
    blackPoints += pts.black;
  }
  return {
    played: Math.max(0, input.played),
    firstTimers: Math.max(0, Math.min(input.firstTimers, input.played)),
    games: gamesCount,
    whitePoints,
    blackPoints,
  };
}
