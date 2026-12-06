import { formatDelta } from "@lcc/i18n";

/** Q30 display: +N / −N / 0 / — */
export function formatRatingDelta(delta: number | null | undefined): string {
  if (delta == null) return "—";
  return formatDelta(delta);
}
