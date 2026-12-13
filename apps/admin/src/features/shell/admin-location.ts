export type AdminNavKey =
  | "dashboard"
  | "applications"
  | "leads"
  | "members"
  | "invites"
  | "venues"
  | "events"
  | "results"
  | "rating"
  | "content"
  | "audit";

export type AuditTab = "journal" | "roles" | "settings" | "erasure";

const NAV_KEYS = new Set<string>([
  "dashboard",
  "applications",
  "leads",
  "members",
  "invites",
  "venues",
  "events",
  "results",
  "rating",
  "content",
  "audit",
]);

function isNavKey(value: string): value is AdminNavKey {
  return NAV_KEYS.has(value);
}

function isAuditTab(value: string): value is AuditTab {
  return (
    value === "journal" ||
    value === "roles" ||
    value === "settings" ||
    value === "erasure"
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pure hash parser (no `window`). Used by AdminShell and tests. */
export function parseLocationHashFromString(hash: string): {
  section: AdminNavKey;
  focusId?: string;
  auditTab?: AuditTab;
} {
  const raw = hash.replace(/^#\/?/, "").trim();
  if (!raw) return { section: "dashboard" };
  const parts = raw.split("/").filter(Boolean);
  const section = parts[0] ?? "dashboard";
  if (!isNavKey(section)) return { section: "dashboard" };
  if (section === "audit" && parts[1] && isAuditTab(parts[1])) {
    return { section, auditTab: parts[1] };
  }
  if (
    (section === "events" || section === "results" || section === "members") &&
    parts[1] &&
    UUID.test(parts[1])
  ) {
    return { section, focusId: parts[1] };
  }
  return { section };
}

/** Keeps organizers off admin-only hashes (AC-7). */
export function clampNavSection(
  section: AdminNavKey,
  allowed: ReadonlySet<string>,
): AdminNavKey {
  return allowed.has(section) ? section : "dashboard";
}
