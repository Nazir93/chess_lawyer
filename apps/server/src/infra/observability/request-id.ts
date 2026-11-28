import { randomUUID } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const REQUEST_ID_HEADER = "x-request-id";

/** Accept incoming UUID (≤36 chars) else mint one (spec 0031 AC-2). */
export function resolveRequestId(incoming: string | string[] | undefined): string {
  const raw = Array.isArray(incoming) ? incoming[0] : incoming;
  if (typeof raw === "string" && raw.length <= 36 && UUID_RE.test(raw)) {
    return raw;
  }
  return randomUUID();
}
