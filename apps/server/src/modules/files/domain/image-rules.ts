/** Decoded image cap (phone photos). JSON body limit must stay above base64 size. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];

export function assertUploadConstraints(input: {
  mime: string;
  sizeBytes: number;
}): { ok: true } | { ok: false; code: "file_invalid" } {
  if (!ALLOWED_MIME.includes(input.mime as AllowedMime)) {
    return { ok: false, code: "file_invalid" };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, code: "file_invalid" };
  }
  return { ok: true };
}

export function finalStorageKey(kind: "avatar" | "venue", fileId: string): string {
  return `${kind}/${fileId}.webp`;
}
