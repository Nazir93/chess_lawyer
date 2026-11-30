/** Spec 0043 AC-5: earliest grantedAt, then id; skip blank displayName. */
export function pickHostName(
  organizers: Array<{
    displayName: string;
    grantedAt: string;
    id?: string;
  }>,
): string | null {
  const sorted = [...organizers].sort((a, b) => {
    if (a.grantedAt < b.grantedAt) return -1;
    if (a.grantedAt > b.grantedAt) return 1;
    const idA = a.id ?? "";
    const idB = b.id ?? "";
    if (idA < idB) return -1;
    if (idA > idB) return 1;
    return 0;
  });
  for (const org of sorted) {
    const name = org.displayName.trim();
    if (name.length > 0) return name;
  }
  return null;
}
