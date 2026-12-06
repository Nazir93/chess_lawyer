import type { EventListItem } from "@lcc/contracts";

/** Map list DTO podium rows into EventCardPast props (spec 0050). */
export function toCardResultsTop(
  resultsTop: EventListItem["resultsTop"] | undefined,
): Array<{ place: number; displayName: string; pointsLabel: string }> {
  return (resultsTop ?? []).slice(0, 3).map((row) => ({
    place: row.place,
    displayName: row.displayName,
    pointsLabel: String(row.points),
  }));
}
