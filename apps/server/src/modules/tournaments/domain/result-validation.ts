export type GameResultCode =
  "white_win" | "black_win" | "draw" | "forfeit_white" | "forfeit_black" | "bye";

export type DraftGame = {
  lineageId?: string;
  roundNo: number | null;
  boardNo?: number | null;
  whiteMemberId: string | null;
  blackMemberId: string | null;
  result: GameResultCode;
};

export type ValidationIssue = {
  code: string;
  message: string;
  index?: number;
};

export function validateGamesDraft(input: {
  system: "swiss" | "round_robin" | "free_play";
  rounds: number;
  allowedMemberIds: ReadonlySet<string>;
  freePlayAfter: boolean;
  games: DraftGame[];
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const pairKeys = new Set<string>();

  input.games.forEach((game, index) => {
    if (game.result === "bye") {
      if (!game.whiteMemberId || game.blackMemberId) {
        issues.push({
          code: "bye_needs_white_only",
          message: "Bye requires white player only",
          index,
        });
      }
    } else if (!game.whiteMemberId || !game.blackMemberId) {
      issues.push({
        code: "players_required",
        message: "Both players required",
        index,
      });
    }

    if (
      game.whiteMemberId &&
      game.blackMemberId &&
      game.whiteMemberId === game.blackMemberId
    ) {
      issues.push({
        code: "same_player",
        message: "Player cannot play themselves",
        index,
      });
    }

    for (const mid of [game.whiteMemberId, game.blackMemberId]) {
      if (mid && !input.allowedMemberIds.has(mid)) {
        issues.push({
          code: "player_not_registered",
          message: "Player not registered for event",
          index,
        });
      }
    }

    if (input.system === "free_play" || game.roundNo == null) {
      if (game.roundNo != null) {
        issues.push({
          code: "round_not_allowed",
          message: "Free play games must not have round_no",
          index,
        });
      }
      if (!input.freePlayAfter && input.system !== "free_play") {
        issues.push({
          code: "free_play_disabled",
          message: "Free play after tournament is disabled",
          index,
        });
      }
    } else {
      if (
        !Number.isInteger(game.roundNo) ||
        game.roundNo < 1 ||
        game.roundNo > input.rounds
      ) {
        issues.push({
          code: "round_out_of_range",
          message: `round_no must be 1..${input.rounds}`,
          index,
        });
      }
    }

    if (game.whiteMemberId && game.blackMemberId && game.roundNo != null) {
      const a = game.whiteMemberId;
      const b = game.blackMemberId;
      const [lo, hi] = a < b ? [a, b] : [b, a];
      const key = `${game.roundNo}:${lo}:${hi}`;
      if (pairKeys.has(key)) {
        issues.push({
          code: "duplicate_pairing",
          message: "Duplicate pairing in the same round",
          index,
        });
      }
      pairKeys.add(key);
    }
  });

  return issues;
}

export function isRatedGame(input: {
  ratingPolicy: "rated" | "unrated";
  system: "swiss" | "round_robin" | "free_play";
  roundNo: number | null;
  freePlayAfter: boolean;
  result: GameResultCode;
}): boolean {
  if (input.ratingPolicy !== "rated") return false;
  if (
    input.result === "forfeit_white" ||
    input.result === "forfeit_black" ||
    input.result === "bye"
  ) {
    return false;
  }
  if (input.roundNo == null) {
    return input.freePlayAfter || input.system === "free_play";
  }
  return true;
}
