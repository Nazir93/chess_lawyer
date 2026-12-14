/** S13: count 1st-place finishes as club “medals” (Assumed from places). */
export function countFirstPlaces(
  places: readonly (number | null | undefined)[],
): number {
  return places.filter((p): p is number => p === 1).length;
}
