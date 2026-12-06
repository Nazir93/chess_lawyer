import { createHash } from "node:crypto";

export type ContactKind = "telegram" | "phone";

/** Normalize contact for hashing (telegram username or phone digits). */
export function normalizeContact(kind: ContactKind, value: string): string {
  const raw = value.trim();
  if (kind === "telegram") {
    return raw.replace(/^@+/, "").toLowerCase();
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) {
    return `7${digits.slice(1)}`;
  }
  return digits;
}

export function hashContact(normalized: string): string {
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

export function contactHashFor(kind: ContactKind, value: string): string {
  return hashContact(normalizeContact(kind, value));
}
