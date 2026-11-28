/** Collapse whitespace and cut to ≤159 code points + ellipsis (spec 0029). */
export function bodyPreview(body: string, maxCodePoints = 159): string {
  const collapsed = body.trim().replace(/\s+/g, " ");
  const chars = [...collapsed];
  if (chars.length <= maxCodePoints) return collapsed;
  return `${chars.slice(0, maxCodePoints).join("")}…`;
}

export function announcementStatus(row: {
  publishedAt: Date | null;
  unpublishedAt: Date | null;
}): "draft" | "published" | "unpublished" {
  if (row.publishedAt && !row.unpublishedAt) return "published";
  if (row.publishedAt && row.unpublishedAt) return "unpublished";
  return "draft";
}

export function isMemberVisible(row: {
  publishedAt: Date | null;
  unpublishedAt: Date | null;
}): boolean {
  return row.publishedAt != null && row.unpublishedAt == null;
}
