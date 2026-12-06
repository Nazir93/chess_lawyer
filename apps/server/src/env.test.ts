import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { validateEnv } from "./env.js";

const rootDir = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..");

function parseDotEnv(contents: string): Record<string, string> {
  const config: Record<string, string> = {};
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    config[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return config;
}

describe("validateEnv", () => {
  const base = {
    DATABASE_URL: "postgresql://lcc:lcc@localhost:5433/lcc",
    VALKEY_URL: "redis://localhost:6380",
  };

  it("accepts a minimal valid config with defaults", () => {
    const env = validateEnv({ ...base });
    expect(env.PORT).toBe(3000);
    expect(env.ROLE).toBe("api");
    expect(env.APP_ENV).toBe("local");
    expect(env.DATABASE_URL).toBe(base.DATABASE_URL);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => validateEnv({ VALKEY_URL: base.VALKEY_URL })).toThrow(
      /Invalid environment/,
    );
  });

  it("coerces PORT from a string", () => {
    const env = validateEnv({ ...base, PORT: "4000" });
    expect(env.PORT).toBe(4000);
  });

  it("accepts values from the root .env.example template", () => {
    const raw = readFileSync(resolve(rootDir, ".env.example"), "utf8");
    expect(() => validateEnv(parseDotEnv(raw))).not.toThrow();
  });

  it("rejects DEV_SESSION_ISSUER unless APP_ENV is local", () => {
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "production",
        TELEGRAM_BOT_TOKEN: "1:token",
        MFA_ENCRYPTION_KEY: "test-mfa-encryption-key",
        INVITE_CODE_PEPPER: "test-invite-pepper",
        CARD_QR_SECRET: "prod-card-qr",
        SESSION_COOKIE_SECURE: "1",
        DEV_SESSION_ISSUER: "1",
      }),
    ).toThrow(/DEV_SESSION_ISSUER/);
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "staging",
        TELEGRAM_BOT_TOKEN: "1:token",
        MFA_ENCRYPTION_KEY: "test-mfa-encryption-key",
        INVITE_CODE_PEPPER: "test-invite-pepper",
        CARD_QR_SECRET: "staging-card-qr",
        SESSION_COOKIE_SECURE: "1",
        DEV_SESSION_ISSUER: "1",
      }),
    ).toThrow(/DEV_SESSION_ISSUER/);
  });

  it("requires TELEGRAM_BOT_TOKEN for api in production", () => {
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "production",
        ROLE: "api",
        TELEGRAM_BOT_TOKEN: "",
        SESSION_COOKIE_SECURE: "1",
        CARD_QR_SECRET: "x",
        MFA_ENCRYPTION_KEY: "k",
        INVITE_CODE_PEPPER: "p",
      }),
    ).toThrow(/TELEGRAM_BOT_TOKEN/);
  });

  it("rejects THROTTLE_OVERRIDE_HIGH in production", () => {
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "production",
        ROLE: "api",
        TELEGRAM_BOT_TOKEN: "1:token",
        MFA_ENCRYPTION_KEY: "k",
        INVITE_CODE_PEPPER: "p",
        CARD_QR_SECRET: "qr",
        SESSION_COOKIE_SECURE: "1",
        THROTTLE_OVERRIDE_HIGH: "1",
      }),
    ).toThrow(/THROTTLE_OVERRIDE_HIGH/);
  });

  it("allows THROTTLE_OVERRIDE_HIGH on staging", () => {
    const env = validateEnv({
      ...base,
      APP_ENV: "staging",
      ROLE: "api",
      TELEGRAM_BOT_TOKEN: "1:token",
      MFA_ENCRYPTION_KEY: "k",
      INVITE_CODE_PEPPER: "p",
      CARD_QR_SECRET: "qr",
      SESSION_COOKIE_SECURE: "1",
      THROTTLE_OVERRIDE_HIGH: "1",
    });
    expect(env.THROTTLE_OVERRIDE_HIGH).toBe(true);
  });

  it("requires CARD_QR_SECRET and SESSION_COOKIE_SECURE in production", () => {
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "production",
        ROLE: "api",
        TELEGRAM_BOT_TOKEN: "1:token",
        MFA_ENCRYPTION_KEY: "k",
        INVITE_CODE_PEPPER: "p",
        SESSION_COOKIE_SECURE: "1",
      }),
    ).toThrow(/CARD_QR_SECRET/);
    expect(() =>
      validateEnv({
        ...base,
        APP_ENV: "production",
        ROLE: "api",
        TELEGRAM_BOT_TOKEN: "1:token",
        MFA_ENCRYPTION_KEY: "k",
        INVITE_CODE_PEPPER: "p",
        CARD_QR_SECRET: "qr",
        SESSION_COOKIE_SECURE: "0",
      }),
    ).toThrow(/SESSION_COOKIE_SECURE/);
  });
});
