/**
 * Paths redacted in JSON ConsoleLogger (spec 0031 AC-2).
 * Nest matches exact key names (case insensitive); wildcard intent from the
 * spec (totp*, *token*, *secret*) is expanded to common field names.
 */
export const LOG_REDACT_PATHS = [
  "password",
  "authorization",
  "cookie",
  "set-cookie",
  "x-telegram-bot-api-secret-token",
  "initData",
  "hash",
  "phone",
  "username",
  "totp",
  "totpSecret",
  "totpCode",
  "backupCode",
  "backupCodes",
  "token",
  "accessToken",
  "refreshToken",
  "sessionToken",
  "botToken",
  "idToken",
  "secret",
  "secretKey",
  "clientSecret",
  "mfaEncryptionKey",
  "dsn",
] as const;
