/**
 * Dual cookie helpers for admin sessions (spec 0007).
 * Nest AuthenticationModule owns a single cookieName (__Host-lcc_app);
 * admin sessions use a separate Strict cookie written manually.
 */

export const APP_SESSION_COOKIE = "__Host-lcc_app";
export const ADMIN_SESSION_COOKIE = "__Host-lcc_admin";

type CookieAttrs = {
  maxAge: number;
  sameSite: "strict" | "lax";
  secure?: boolean;
};

export function serializeNamedCookie(
  name: string,
  value: string,
  attrs: CookieAttrs,
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${Math.max(0, Math.floor(attrs.maxAge))}`,
    "Path=/",
    "HttpOnly",
  ];
  if (attrs.secure ?? true) parts.push("Secure");
  const ss = attrs.sameSite;
  parts.push(`SameSite=${ss[0]!.toUpperCase()}${ss.slice(1)}`);
  return parts.join("; ");
}

export function serializeAdminSessionCookie(
  token: string,
  maxAgeSeconds: number,
  secure = true,
): string {
  return serializeNamedCookie(ADMIN_SESSION_COOKIE, token, {
    maxAge: maxAgeSeconds,
    sameSite: "strict",
    secure,
  });
}

export function clearAdminSessionCookie(secure = true): string {
  return serializeNamedCookie(ADMIN_SESSION_COOKIE, "", {
    maxAge: 0,
    sameSite: "strict",
    secure,
  });
}

/** Trim per RFC 6265 §5.2 (space/tab only). */
function trimSpaces(text: string): string {
  return text.replace(/^[ \t]+|[ \t]+$/g, "");
}

export function readNamedCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (!header) return undefined;
  for (const pair of header.split(";")) {
    const eq = pair.indexOf("=");
    if (eq === -1) continue;
    if (trimSpaces(pair.slice(0, eq)) !== name) continue;
    let value = trimSpaces(pair.slice(eq + 1));
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1);
    }
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

export function isAdminRequestHost(
  hostHeader: string | undefined,
  adminOrigin: string,
): boolean {
  if (!hostHeader) return false;
  const host = hostHeader.split(":")[0]?.toLowerCase() ?? "";
  if (host.startsWith("admin.")) return true;
  try {
    const adminHost = new URL(adminOrigin).hostname.toLowerCase();
    // Local: admin SPA and API share localhost; Origin/Referer decide.
    if (host === adminHost) return true;
  } catch {
    /* ignore bad ADMIN_ORIGIN */
  }
  return false;
}

export function isAdminOrigin(
  originHeader: string | undefined,
  refererHeader: string | undefined,
  adminOrigin: string,
): boolean {
  const candidates = [originHeader, refererHeader].filter(Boolean) as string[];
  let admin: URL;
  try {
    admin = new URL(adminOrigin);
  } catch {
    return false;
  }
  for (const raw of candidates) {
    try {
      const u = new URL(raw);
      if (u.origin === admin.origin) return true;
    } catch {
      /* skip */
    }
  }
  return false;
}
