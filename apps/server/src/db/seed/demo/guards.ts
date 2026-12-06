const ALLOWED_APP_ENV = new Set(["local", "staging"]);

/** Host substrings that look like production DBs (deny even if APP_ENV mis-set). */
const PRODUCTION_HOST_PATTERNS = [
  /\.rds\.amazonaws\.com$/i,
  /\.postgres\.yandexcloud\.net$/i,
  /\.db\.cloud\.ru$/i,
  /(^|\.)prod(\.|$)/i,
  /production/i,
];

export type DemoSeedGuardResult =
  { ok: true; appEnv: string } | { ok: false; reason: string };

export function assertDemoSeedAllowed(input: {
  appEnv: string | undefined;
  databaseUrl: string | undefined;
}): DemoSeedGuardResult {
  const raw = input.appEnv;
  if (raw === undefined || String(raw).trim() === "") {
    return {
      ok: false,
      reason: "seed:demo refuses unset APP_ENV (set local or staging explicitly)",
    };
  }
  const appEnv = String(raw).trim();
  if (!ALLOWED_APP_ENV.has(appEnv)) {
    return {
      ok: false,
      reason: `seed:demo refuses APP_ENV=${appEnv} (allow-list: local, staging)`,
    };
  }
  const url = input.databaseUrl ?? "";
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return { ok: false, reason: "seed:demo refuses invalid DATABASE_URL" };
  }
  for (const pattern of PRODUCTION_HOST_PATTERNS) {
    if (pattern.test(host)) {
      return {
        ok: false,
        reason: `seed:demo refuses DATABASE_URL host matching ${pattern}`,
      };
    }
  }
  return { ok: true, appEnv };
}
