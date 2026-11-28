/** Opaque compound cursor for audit list: createdAt DESC, id DESC (AC-1). */

export function encodeAuditCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}|${id}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function decodeAuditCursor(
  cursor: string,
): { createdAt: Date; id: string } | null {
  const sep = cursor.indexOf("|");
  if (sep <= 0 || sep === cursor.length - 1) return null;
  const iso = cursor.slice(0, sep);
  const id = cursor.slice(sep + 1);
  if (!UUID_RE.test(id)) return null;
  const createdAt = new Date(iso);
  if (Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}
