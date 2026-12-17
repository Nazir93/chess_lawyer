import { pickActorLabel } from "./actor-label.js";

/** Build actorId → display label from batched profile / membership rows (0079 AC-1). */
export function mergeActorLabels(
  actorIds: string[],
  names: Map<string, string | null | undefined>,
  numbers: Map<string, string | null | undefined>,
): Map<string, string> {
  const labels = new Map<string, string>();
  for (const id of actorIds) {
    const label = pickActorLabel({
      displayName: names.get(id),
      membershipNumber: numbers.get(id),
    });
    if (label) labels.set(id, label);
  }
  return labels;
}
