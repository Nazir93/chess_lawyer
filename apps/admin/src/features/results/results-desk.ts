/** Pure helpers for A08 results desk (spec 0074). */

export type RoundDraft = { roundNo: string };

export function roundOptionsFrom(
  rows: readonly RoundDraft[],
  plannedRounds: number | null,
): string[] {
  const fromGames = rows
    .map((r) => r.roundNo.trim())
    .filter((n) => n !== "" && !Number.isNaN(Number(n)));
  const planned =
    plannedRounds != null
      ? Array.from({ length: Math.max(plannedRounds, 1) }, (_, i) => String(i + 1))
      : [];
  return Array.from(new Set([...planned, ...fromGames])).sort(
    (a, b) => Number(a) - Number(b),
  );
}

export function filterRowsByRound<T extends RoundDraft>(
  rows: readonly T[],
  roundFilter: string,
): Array<{ row: T; idx: number }> {
  const indexed = rows.map((row, idx) => ({ row, idx }));
  if (roundFilter === "all") return indexed;
  return indexed.filter(({ row }) => row.roundNo.trim() === roundFilter);
}

export function standingDisplayName(
  standing: {
    displayName?: string | null;
    membershipNumber?: string | null;
    memberId: string;
  },
  participants: readonly {
    memberId: string;
    membershipNumber: string;
    displayName: string;
  }[],
): string {
  if (standing.displayName) {
    return standing.membershipNumber
      ? `${standing.membershipNumber} · ${standing.displayName}`
      : standing.displayName;
  }
  const p = participants.find((x) => x.memberId === standing.memberId);
  return p ? `${p.membershipNumber} · ${p.displayName}` : standing.memberId.slice(0, 8);
}
