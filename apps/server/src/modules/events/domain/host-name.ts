/** Spec 0043 AC-5: earliest grantedAt, then id; skip blank displayName. */
export function pickHostName(
  organizers: Array<{
    displayName: string;
    grantedAt: string;
    id?: string;
  }>,
): string | null {
  const sorted = [...organizers].sort((a, b) => {
    const byTime = a.grantedAt.localeCompare(b.grantedAt);
    if (byTime !== 0) return byTime;
    return (a.id ?? "").localeCompare(b.id ?? "");
  });
  for (const org of sorted) {
    const name = org.displayName.trim();
    if (name.length > 0) return name;
  }
  return null;
}
