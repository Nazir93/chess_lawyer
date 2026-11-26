import { z } from "zod";

const boolFromEnv = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((v) => {
    if (v === undefined) return false;
    if (typeof v === "boolean") return v;
    return v === "1" || v.toLowerCase() === "true";
  });

export const envSchema = z
  .object({
    APP_ENV: z.enum(["local", "staging", "production"]).default("local"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    ROLE: z.enum(["api", "worker"]).default("api"),
    DATABASE_URL: z.string().min(1),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    VALKEY_URL: z.string().min(1).default("redis://localhost:6379"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "log", "debug", "verbose"])
      .default("log"),
    DEV_SESSION_ISSUER: boolFromEnv,
    LEADS_PUBLIC_ENABLED: boolFromEnv,
    PRIVACY_OPERATOR_PLACEHOLDER: z.string().default("Оператор ПДн (уточняется)"),
    SUPERADMIN_TELEGRAM_IDS: z.string().default(""),
    SESSION_COOKIE_SECURE: boolFromEnv,
    TELEGRAM_BOT_TOKEN: z.string().default(""),
    TELEGRAM_BOT_USERNAME: z.string().default(""),
    APP_ORIGIN: z.string().default("http://localhost:5173"),
    ADMIN_ORIGIN: z.string().default("http://localhost:5174"),
    MFA_ENCRYPTION_KEY: z.string().default(""),
    INVITE_CODE_PEPPER: z.string().default(""),
  })
  .superRefine((data, ctx) => {
    if (
      data.ROLE === "api" &&
      (data.APP_ENV === "staging" || data.APP_ENV === "production") &&
      !data.TELEGRAM_BOT_TOKEN
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["TELEGRAM_BOT_TOKEN"],
        message: "TELEGRAM_BOT_TOKEN is required for api in staging/production",
      });
    }
    if (
      data.ROLE === "api" &&
      (data.APP_ENV === "staging" || data.APP_ENV === "production") &&
      !data.MFA_ENCRYPTION_KEY
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["MFA_ENCRYPTION_KEY"],
        message: "MFA_ENCRYPTION_KEY is required for api in staging/production",
      });
    }
    if (
      data.ROLE === "api" &&
      (data.APP_ENV === "staging" || data.APP_ENV === "production") &&
      !data.INVITE_CODE_PEPPER
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["INVITE_CODE_PEPPER"],
        message: "INVITE_CODE_PEPPER is required for api in staging/production",
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${details}`);
  }
  if (parsed.data.APP_ENV === "production" && parsed.data.DEV_SESSION_ISSUER) {
    throw new Error(
      "Invalid environment: DEV_SESSION_ISSUER cannot be enabled when APP_ENV=production",
    );
  }
  return parsed.data;
}
