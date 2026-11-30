/** Format membership number from sequence value (Q13 / BR13). */
export function formatMembershipNumber(seq: number, prefix = "LCC-", pad = 4): string {
  const width = seq > 9999 ? Math.max(pad, String(seq).length) : pad;
  return `${prefix}${String(seq).padStart(width, "0")}`;
}
