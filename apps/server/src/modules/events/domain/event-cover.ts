/** Effective card cover: event override, else venue (spec 0080 AC-4). */
export function resolveEventCoverFileId(
  eventCoverFileId: string | null | undefined,
  venueCoverFileId: string | null | undefined,
): string | null {
  return eventCoverFileId ?? venueCoverFileId ?? null;
}
