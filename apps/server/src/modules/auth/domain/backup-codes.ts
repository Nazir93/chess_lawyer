import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const CODE_COUNT = 10;
const CODE_BYTES = 5;

/** 10 single use backup codes (crockford-ish hex uppercase). */
export function generateBackupCodes(count = CODE_COUNT): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    codes.push(randomBytes(CODE_BYTES).toString("hex").toUpperCase());
  }
  return codes;
}

export function hashBackupCode(code: string, pepper: string): string {
  return createHash("sha256")
    .update(`${normalizeCode(code)}:${pepper}`, "utf8")
    .digest("hex");
}

export function hashBackupCodes(codes: string[], pepper: string): string[] {
  return codes.map((c) => hashBackupCode(c, pepper));
}

/** Serialize hashes for admin_mfa.backup_codes_hash (JSON array). */
export function serializeBackupHashes(hashes: string[]): string {
  return JSON.stringify(hashes);
}

export function parseBackupHashes(raw: string): string[] {
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed) || !parsed.every((h) => typeof h === "string")) {
    throw new Error("invalid backup hash payload");
  }
  return parsed;
}

/**
 * Consume one matching backup code. Returns remaining hashes, or null if none match.
 */
export function consumeBackupCode(
  hashes: string[],
  code: string,
  pepper: string,
): string[] | null {
  const target = Buffer.from(hashBackupCode(code, pepper), "utf8");
  let idx = -1;
  for (let i = 0; i < hashes.length; i++) {
    const candidate = Buffer.from(hashes[i]!, "utf8");
    if (candidate.length === target.length && timingSafeEqual(candidate, target)) {
      idx = i;
      break;
    }
  }
  if (idx < 0) return null;
  return hashes.filter((_, i) => i !== idx);
}

function normalizeCode(code: string): string {
  return code.replace(/[\s-]/g, "").toUpperCase();
}
