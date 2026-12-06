/** Spec 0047 AC-3: hide WDL/stats card when both counts are zero. */
export function showMemberRatingStats(input: {
  ratedGamesCount: number;
  tournamentsCount: number;
}): boolean {
  return input.ratedGamesCount > 0 || input.tournamentsCount > 0;
}
