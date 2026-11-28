import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const CODE_BYTES = 16;
export const INVITE_START_PREFIX = "invite_";

export function generateInviteCode(): string {
  return randomBytes(CODE_BYTES).toString("base64url");
}

export function hashInviteCode(code: string, pepper: string): string {
  return createHash("sha256")
    .update(`${normalizeCode(code)}:${pepper}`, "utf8")
    .digest("hex");
}

export function inviteCodesEqual(leftHash: string, rightHash: string): boolean {
  const a = Buffer.from(leftHash, "utf8");
  const b = Buffer.from(rightHash, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Parse `invite_<code>` start_param / deep link; null if shape wrong. */
export function parseInviteStartParam(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith(INVITE_START_PREFIX)) return null;
  const code = trimmed.slice(INVITE_START_PREFIX.length);
  return code.length > 0 ? code : null;
}

export function buildInviteStartParam(code: string): string {
  return `${INVITE_START_PREFIX}${normalizeCode(code)}`;
}

export function buildInviteDeepLinks(input: {
  code: string;
  appOrigin: string;
  botUsername: string;
}): { startParam: string; appLink: string; telegramLink: string | null } {
  const startParam = buildInviteStartParam(input.code);
  const appLink = `${input.appOrigin.replace(/\/$/, "")}/?invite=${encodeURIComponent(input.code)}`;
  const bot = input.botUsername.replace(/^@/, "");
  const telegramLink = bot
    ? `https://t.me/${bot}?startapp=${encodeURIComponent(startParam)}`
    : null;
  return { startParam, appLink, telegramLink };
}

function normalizeCode(code: string): string {
  return code.trim();
}
