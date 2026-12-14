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
    /**
     * Staging/local load windows only. When true, raises global throttler limit.
     * Ignored (forced off) in production.
     */
    THROTTLE_OVERRIDE_HIGH: boolFromEnv,
    LEADS_PUBLIC_ENABLED: boolFromEnv,
    PUBLIC_SITE_ORIGIN: z.string().default("http://localhost:4321"),
    SMARTCAPTCHA_SERVER_KEY: z.string().default(""),
    CAPTCHA_BYPASS_TOKEN: z.string().default(""),
    PRIVACY_OPERATOR_PLACEHOLDER: z.string().default("Асланов Назир Имамудинович"),
    SUPERADMIN_TELEGRAM_IDS: z.string().default(""),
    /** Staging/local only: upsert admin password for first SUPERADMIN_TELEGRAM_IDS. */
    ADMIN_BOOTSTRAP_LOGIN: z.string().default(""),
    ADMIN_BOOTSTRAP_PASSWORD: z.string().default(""),
    /** Optional public HTTPS base for Telegram sendPhoto cover URLs (feature 78). */
    PUBLIC_FILE_BASE_URL: z.string().default(""),
    SESSION_COOKIE_SECURE: boolFromEnv,
    TELEGRAM_BOT_TOKEN: z.string().default(""),
    TELEGRAM_BOT_USERNAME: z.string().default(""),
    TELEGRAM_WEBHOOK_SECRET: z.string().default(""),
    TELEGRAM_WEBHOOK_URL: z.string().default(""),
    /** Optional closed club chat id for Q14 kick on suspend/terminate. */
    TELEGRAM_CLUB_CHAT_ID: z.string().default(""),
    APP_ORIGIN: z.string().default("http://localhost:5173"),
    ADMIN_ORIGIN: z.string().default("http://localhost:5174"),
    MFA_ENCRYPTION_KEY: z.string().default(""),
    INVITE_CODE_PEPPER: z.string().default(""),
    CARD_QR_SECRET: z.string().default(""),
    /** Web Push VAPID (empty locally → push disabled). */
    VAPID_PUBLIC_KEY: z.string().default(""),
    VAPID_PRIVATE_KEY: z.string().default(""),
    VAPID_SUBJECT: z.string().default("mailto:ops@lawyerchess.local"),
    S3_ENDPOINT: z.string().default(""),
    S3_REGION: z.string().default("us-east-1"),
    S3_BUCKET_FILES: z.string().default("lcc-files"),
    S3_ACCESS_KEY: z.string().default(""),
    S3_SECRET_KEY: z.string().default(""),
    S3_FORCE_PATH_STYLE: boolFromEnv,
    FILES_SIGNED_URL_TTL_SEC: z.coerce.number().int().positive().default(600),
    FILES_LOCAL_DIR: z.string().default(".data/files"),
    /** Server-only GlitchTip/Sentry DSN (spec 0031 AC-2). Empty = disabled. */
    GLITCHTIP_DSN: z.string().default(""),
    /** Uptime Kuma push URL for queue lag (worker). */
    UPTIME_KUMA_PUSH_URL_QUEUE: z.string().default(""),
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
    if (
      data.ROLE === "api" &&
      (data.APP_ENV === "staging" || data.APP_ENV === "production") &&
      !data.CARD_QR_SECRET
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CARD_QR_SECRET"],
        message: "CARD_QR_SECRET is required for api in staging/production",
      });
    }
    if (
      (data.APP_ENV === "staging" || data.APP_ENV === "production") &&
      !data.SESSION_COOKIE_SECURE
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["SESSION_COOKIE_SECURE"],
        message: "SESSION_COOKIE_SECURE must be enabled in staging/production",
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
  if (parsed.data.DEV_SESSION_ISSUER && parsed.data.APP_ENV !== "local") {
    throw new Error(
      "Invalid environment: DEV_SESSION_ISSUER is allowed only when APP_ENV=local",
    );
  }
  if (parsed.data.THROTTLE_OVERRIDE_HIGH && parsed.data.APP_ENV === "production") {
    throw new Error(
      "Invalid environment: THROTTLE_OVERRIDE_HIGH is not allowed when APP_ENV=production",
    );
  }
  return parsed.data;
}
