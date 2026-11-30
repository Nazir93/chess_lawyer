import { generate, generateSecret, generateURI, verify } from "otplib";

const ISSUER = "Lawyer Chess Club Admin";

export function createTotpSecret(): string {
  return generateSecret();
}

export function buildOtpauthUrl(secret: string, label: string): string {
  return generateURI({
    issuer: ISSUER,
    label: label || "admin",
    secret,
  });
}

export async function generateTotpCode(secret: string): Promise<string> {
  const result = await generate({ secret });
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && "token" in result) {
    return String((result as { token: string }).token);
  }
  throw new Error("totp generate failed");
}

export async function verifyTotpCode(secret: string, token: string): Promise<boolean> {
  const cleaned = token.replace(/\s/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  const result = await verify({
    secret,
    token: cleaned,
    // ±1 step window for clock skew
    epochTolerance: 30,
  });
  if (result && typeof result === "object" && "valid" in result) {
    return Boolean((result as { valid: boolean }).valid);
  }
  return Boolean(result);
}
