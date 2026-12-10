export type StandingChartRow = {
  rating?: number | null;
  /** Ledger oldRating for this tournament when rated (spec 0062). */
  preEventRating?: number | null;
  points: number;
  wins: number;
  draws: number;
  losses: number;
};

export type HistogramBandId = "novice" | "r1200" | "r1400" | "r1600" | "r1800";

export type HistogramBand = {
  id: HistogramBandId;
  count: number;
};

export type ScatterPoint = {
  rating: number;
  /** Score rate 0..1 */
  scoreRate: number;
};

const BAND_ORDER: HistogramBandId[] = ["novice", "r1200", "r1400", "r1600", "r1800"];

/** Prefer ledger oldRating; fall back to current standing rating (0061 Assumed). */
export function preEventRating(
  row: Pick<StandingChartRow, "rating" | "preEventRating">,
): number | null {
  const snap = row.preEventRating;
  if (snap != null && Number.isFinite(snap)) return snap;
  const { rating } = row;
  if (rating == null || !Number.isFinite(rating)) return null;
  return rating;
}

export function ratingBand(rating: number | null | undefined): HistogramBandId {
  if (rating == null || !Number.isFinite(rating)) return "novice";
  if (rating < 1200) return "novice";
  if (rating < 1400) return "r1200";
  if (rating < 1600) return "r1400";
  if (rating < 1800) return "r1600";
  return "r1800";
}

export function buildRatingHistogram(
  rows: readonly StandingChartRow[],
): HistogramBand[] {
  const counts: Record<HistogramBandId, number> = {
    novice: 0,
    r1200: 0,
    r1400: 0,
    r1600: 0,
    r1800: 0,
  };
  for (const row of rows) {
    counts[ratingBand(preEventRating(row))] += 1;
  }
  return BAND_ORDER.map((id) => ({ id, count: counts[id] }));
}

export function buildStrengthScatter(
  rows: readonly StandingChartRow[],
  minGames = 3,
): ScatterPoint[] {
  const points: ScatterPoint[] = [];
  for (const row of rows) {
    const rating = preEventRating(row);
    if (rating == null) continue;
    const games = row.wins + row.draws + row.losses;
    if (games < minGames) continue;
    const rate = Math.min(1, Math.max(0, row.points / games));
    points.push({ rating, scoreRate: rate });
  }
  return points;
}
