import { formatDelta } from "@lcc/i18n";

/** Q30 display: +N / −N / 0 / — */
export function ratingDeltaTone(
  delta: number | null | undefined,
): "positive" | "negative" | "zero" | undefined {
  if (delta == null) return undefined;
  if (delta > 0) return "positive";
  if (delta < 0) return "negative";
  return "zero";
}

/** Chess score from the member's color and personal result. */
export function gameScoreLabel(
  color: "white" | "black",
  result: "win" | "draw" | "loss",
): string {
  if (result === "draw") return "½–½";
  if (color === "white") return result === "win" ? "1–0" : "0–1";
  return result === "win" ? "0–1" : "1–0";
}

export function formatRatingDelta(delta: number | null | undefined): string {
  if (delta == null) return "—";
  return formatDelta(delta);
}

/** Win rate percent; 0 when there are no games. */
export function winRatePct(wins: number, draws: number, losses: number): number {
  const total = wins + draws + losses;
  if (total === 0) return 0;
  return Math.round((wins / total) * 100);
}
