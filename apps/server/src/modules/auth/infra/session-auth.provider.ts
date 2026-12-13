import { Injectable, type ExecutionContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from "@nestjs/authentication";
import { createHash } from "node:crypto";
import type { AppEnv } from "../../../env.js";
import { PrincipalLoader, type AuthClient, type AuthUser } from "../../access/index.js";
import { SettingsService } from "../../settings/index.js";
import {
  adminCookieName,
  appCookieName,
  isAdminOrigin,
  isAdminRequestHost,
  readNamedCookie,
} from "./admin-cookie.js";
import { PostgresSessionStore } from "./postgres-session.store.js";

@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly principals: PrincipalLoader,
    private readonly config: ConfigService<AppEnv, true>,
    private readonly settings: SettingsService,
    private readonly sessionStore: PostgresSessionStore,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  override async authenticate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
      url?: string;
      originalUrl?: string;
      path?: string;
      method?: string;
    }>();

    if (
      this.sessions.isCrossOriginWrite({
        headers: request.headers ?? {},
        method: request.method,
      })
    ) {
      return null;
    }

    const cookieHeader = headerValue(request.headers, "cookie");
    const host = headerValue(request.headers, "host");
    const origin = headerValue(request.headers, "origin");
    const referer = headerValue(request.headers, "referer");
    const adminOrigin = this.config.get("ADMIN_ORIGIN", { infer: true });
    const path = request.path ?? request.url ?? request.originalUrl ?? "";
    const pathOnly = path.split("?")[0] ?? path;

    const secure = Boolean(this.config.get("SESSION_COOKIE_SECURE", { infer: true }));
    const adminToken = readNamedCookie(cookieHeader, adminCookieName(secure));
    const appToken = readNamedCookie(cookieHeader, appCookieName(secure));

    // Admin cookie wins on admin hosts/routes. Also on POST /v1/files when the
    // admin SPA uploads a cover (path is not under /v1/admin/*).
    const preferAdmin =
      pathOnly.startsWith("/v1/admin") ||
      pathOnly.startsWith("/v1/auth/admin") ||
      (pathOnly === "/v1/files" && Boolean(adminToken)) ||
      isAdminRequestHost(host, adminOrigin) ||
      isAdminOrigin(origin, referer, adminOrigin);

    // AC-4: admin routes never accept the app cookie as authority.
    const token = preferAdmin ? adminToken : (appToken ?? undefined);
    if (!token) return null;

    // Idle check against DB lastSeenAt BEFORE Nest validate() slides the clock.
    const pre = await this.sessionStore.getSession(sha256Token(token));
    if (pre && resolveClient(pre.metadata?.client) === "admin") {
      if (!(await this.adminIdleOk(pre))) {
        await this.sessions.discard(pre.id);
        return null;
      }
    }

    const session = await this.sessions.validate(token);
    if (!session) return null;

    if (preferAdmin && resolveClient(session.metadata?.client) !== "admin") {
      return null;
    }

    const user = await this.validate(session);
    if (user === null || user === undefined) {
      await this.sessions.discard(session.id);
      return null;
    }

    const { extra: _, ...stored } = session;
    return { user, session: stored, mfa: session.mfa };
  }

  protected async validate(session: SessionRecord): Promise<AuthUser | null> {
    const principal = await this.principals.loadByUserId(session.userId);
    if (principal.base === "blocked" || principal.userId === null) {
      return null;
    }
    const client = resolveClient(session.metadata?.client);
    return { id: session.userId, client, principal };
  }

  private async adminIdleOk(session: SessionRecord): Promise<boolean> {
    const br06 = (await this.settings.getBusinessRule("BR06")) as {
      idleMinutes: number;
    };
    const minutes =
      Number.isFinite(br06.idleMinutes) && br06.idleMinutes > 0 ? br06.idleMinutes : 30;
    const last = session.lastActiveAt?.getTime?.() ?? session.createdAt.getTime();
    return Date.now() < last + minutes * 60_000;
  }
}

function resolveClient(raw: unknown): AuthClient {
  if (raw === "admin" || raw === "pwa" || raw === "miniapp") return raw;
  return "miniapp";
}

function sha256Token(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function headerValue(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0];
  return typeof raw === "string" ? raw : undefined;
}
