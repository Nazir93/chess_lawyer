/**
 * Dual cookie helpers for admin sessions (spec 0007).
 * Nest AuthenticationModule owns the app cookie; admin uses a separate Strict cookie.
 * `__Host-` names require Secure (HTTPS). On local HTTP (`SESSION_COOKIE_SECURE=0`)
 * we drop the prefix so browsers accept the cookie.
 */

export const APP_SESSION_COOKIE = "__Host-lcc_app";
export const ADMIN_SESSION_COOKIE = "__Host-lcc_admin";

export function appCookieName(secure: boolean): string {
  return secure ? APP_SESSION_COOKIE : "lcc_app";
}

export function adminCookieName(secure: boolean): string {
  return secure ? ADMIN_SESSION_COOKIE : "lcc_admin";
}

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
  return serializeNamedCookie(adminCookieName(secure), token, {
    maxAge: maxAgeSeconds,
    sameSite: "strict",
    secure,
  });
}

export function clearAdminSessionCookie(secure = true): string {
  return serializeNamedCookie(adminCookieName(secure), "", {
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
  const hostWithPort = hostHeader.toLowerCase();
  const host = hostWithPort.split(":")[0] ?? "";
  if (host.startsWith("admin.")) return true;
  try {
    const admin = new URL(adminOrigin);
    const adminHost = admin.hostname.toLowerCase();
    // Local loopback: admin and app share 127.0.0.1 / localhost.
    // Prefer Origin/Referer (isAdminOrigin); only match Host when port differs
    // (e.g. admin on :5174 vs app on :5173) or when not loopback.
    const loopback = host === "localhost" || host === "127.0.0.1" || host === "::1";
    if (loopback) {
      const adminPort = admin.port || (admin.protocol === "https:" ? "443" : "80");
      const reqPort =
        hostWithPort.includes(":") && !hostWithPort.startsWith("[")
          ? hostWithPort.split(":")[1]!
          : "80";
      return reqPort === adminPort && host === adminHost;
    }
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
