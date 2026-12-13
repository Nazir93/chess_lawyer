import { createHash } from "node:crypto";
import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SignInService } from "@nestjs/authentication";
import { and, eq, isNull } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { roles } from "../../../db/schema/access.js";
import { authSessions, users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";
import { PrincipalLoader } from "../../access/index.js";
import { SettingsService } from "../../settings/index.js";
import { issueBotHandoff, verifyBotHandoff } from "../domain/bot-handoff.js";
import { verifyInitData } from "../domain/verify-init-data.js";
import {
  type TelegramLoginPayload,
  verifyTelegramLogin,
} from "../domain/verify-telegram-login.js";
import { InitDataReplayStore } from "../infra/initdata-replay.store.js";

const HANDOFF_TTL_SECONDS = 10 * 60;

@Injectable()
export class MiniAppAuthService {
  private readonly log = new Logger(MiniAppAuthService.name);

  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly settings: SettingsService,
    private readonly replay: InitDataReplayStore,
    private readonly signIn: SignInService,
    private readonly principals: PrincipalLoader,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  async authenticate(initData: string) {
    const botToken = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    if (!botToken) {
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "Bot token is not configured",
      });
    }

    const br04 = (await this.settings.getBusinessRule("BR04")) as {
      maxAgeHours: number;
    };
    const maxAgeSeconds = br04.maxAgeHours * 3600;
    const nowSeconds = Math.floor(Date.now() / 1000);

    const verified = verifyInitData(initData, {
      botToken,
      maxAgeSeconds,
      nowSeconds,
    });
    if (!verified.ok) {
      const keys = [...new URLSearchParams(initData).keys()].sort().join(",");
      this.log.warn(
        `miniapp auth rejected code=${verified.code} len=${initData.length} keys=${keys}`,
      );
      throw new UnauthorizedException({
        code: verified.code,
        message:
          verified.code === "initdata_stale"
            ? "Telegram data is stale; reopen the Mini App"
            : "Invalid Telegram data",
      });
    }

    const remainingTtl = Math.max(1, verified.authDate + maxAgeSeconds - nowSeconds);

    const begin = await this.replay.tryBegin(verified.hash, remainingTtl);
    if (begin === "exists") {
      const existingUserId = await this.replay.getUserId(verified.hash);
      if (existingUserId) {
        const principal = await this.principals.loadByUserId(existingUserId);
        if (principal.base === "blocked") {
          throw new ForbiddenException({
            code: "account_blocked",
            message: "Account is blocked",
          });
        }
        const active = await this.hasActiveClientSession(existingUserId, "miniapp");
        if (active) {
          await this.signIn.signIn(existingUserId, {
            method: "telegram-miniapp",
            metadata: { client: "miniapp" },
          });
          return {
            userId: existingUserId,
            base: principal.base,
            startParam: verified.startParam,
          };
        }
      }
      throw new UnauthorizedException({
        code: "initdata_replay",
        message: "Telegram data was already used",
      });
    }

    try {
      const userId = await this.upsertUser(verified.user.id, verified.user.username);
      await this.ensureSuperadmin(userId, verified.user.id);

      const principal = await this.principals.loadByUserId(userId);
      if (principal.base === "blocked") {
        await this.replay.release(verified.hash);
        throw new ForbiddenException({
          code: "account_blocked",
          message: "Account is blocked",
        });
      }

      await this.signIn.signIn(userId, {
        method: "telegram-miniapp",
        metadata: { client: "miniapp" },
      });
      await this.replay.bindUser(verified.hash, userId, remainingTtl);
      await this.replay.indexUser(verified.hash, userId, remainingTtl);

      return {
        userId,
        base: principal.base,
        startParam: verified.startParam,
      };
    } catch (error) {
      await this.replay.release(verified.hash).catch(() => undefined);
      throw error;
    }
  }

  issueHandoffUrl(telegramId: number): string | null {
    const botToken = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    const appOrigin = this.config.get("APP_ORIGIN", { infer: true });
    if (!botToken || !appOrigin) return null;
    const token = issueBotHandoff(telegramId, botToken);
    const base = appOrigin.replace(/\/$/, "");
    return `${base}/?handoff=${encodeURIComponent(token)}`;
  }

  /** Signed link from the bot (/start) when Mini App initData is unavailable. */
  async authenticateHandoff(token: string) {
    const botToken = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    if (!botToken) {
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "Bot token is not configured",
      });
    }
    const verified = verifyBotHandoff(token, botToken);
    if (!verified.ok) {
      this.log.warn(`handoff auth rejected code=${verified.code}`);
      throw new UnauthorizedException({
        code: verified.code,
        message:
          verified.code === "handoff_stale"
            ? "Login link expired; send /start to the bot again"
            : "Invalid login link",
      });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const begin = await this.replay.tryBegin(tokenHash, HANDOFF_TTL_SECONDS, "handoff");
    if (begin === "exists") {
      throw new UnauthorizedException({
        code: "handoff_invalid",
        message: "Invalid login link",
      });
    }

    try {
      const userId = await this.upsertUser(verified.telegramId, undefined);
      await this.ensureSuperadmin(userId, verified.telegramId);
      const principal = await this.principals.loadByUserId(userId);
      if (principal.base === "blocked") {
        await this.replay.release(tokenHash, "handoff");
        throw new ForbiddenException({
          code: "account_blocked",
          message: "Account is blocked",
        });
      }
      await this.signIn.signIn(userId, {
        method: "telegram-bot-handoff",
        metadata: { client: "miniapp" },
      });
      await this.replay.bindUser(tokenHash, userId, HANDOFF_TTL_SECONDS, "handoff");
      return { userId, base: principal.base };
    } catch (error) {
      if (
        !(error instanceof ForbiddenException) &&
        !(error instanceof UnauthorizedException)
      ) {
        await this.replay.release(tokenHash, "handoff").catch(() => undefined);
      }
      throw error;
    }
  }

  async authenticateLogin(payload: TelegramLoginPayload) {
    const botToken = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    if (!botToken) {
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "Bot token is not configured",
      });
    }

    const br04 = (await this.settings.getBusinessRule("BR04")) as {
      maxAgeHours: number;
    };
    const maxAgeSeconds = br04.maxAgeHours * 3600;
    const nowSeconds = Math.floor(Date.now() / 1000);

    const verified = verifyTelegramLogin(payload, {
      botToken,
      maxAgeSeconds,
      nowSeconds,
    });
    if (!verified.ok) {
      throw new UnauthorizedException({
        code: verified.code,
        message:
          verified.code === "login_stale"
            ? "Telegram login data is stale; sign in again"
            : "Invalid Telegram login data",
      });
    }

    const remainingTtl = Math.max(1, verified.authDate + maxAgeSeconds - nowSeconds);
    const kind = "tglogin" as const;

    const begin = await this.replay.tryBegin(verified.hash, remainingTtl, kind);
    if (begin === "exists") {
      const existingUserId = await this.replay.getUserId(verified.hash, kind);
      if (existingUserId) {
        const principal = await this.principals.loadByUserId(existingUserId);
        if (principal.base === "blocked") {
          throw new ForbiddenException({
            code: "account_blocked",
            message: "Account is blocked",
          });
        }
        const active = await this.hasActiveClientSession(existingUserId, "pwa");
        if (active) {
          await this.signIn.signIn(existingUserId, {
            method: "telegram-login",
            metadata: { client: "pwa" },
          });
          return { userId: existingUserId, base: principal.base };
        }
      }
      throw new UnauthorizedException({
        code: "login_replay",
        message: "Telegram login data was already used",
      });
    }

    try {
      const userId = await this.upsertUser(verified.user.id, verified.user.username);
      await this.ensureSuperadmin(userId, verified.user.id);

      const principal = await this.principals.loadByUserId(userId);
      if (principal.base === "blocked") {
        await this.replay.release(verified.hash, kind);
        throw new ForbiddenException({
          code: "account_blocked",
          message: "Account is blocked",
        });
      }

      await this.signIn.signIn(userId, {
        method: "telegram-login",
        metadata: { client: "pwa" },
      });
      await this.replay.bindUser(verified.hash, userId, remainingTtl, kind);
      await this.replay.indexUser(verified.hash, userId, remainingTtl, kind);

      return { userId, base: principal.base };
    } catch (error) {
      await this.replay.release(verified.hash, kind).catch(() => undefined);
      throw error;
    }
  }

  async logout(
    userId: string,
    client: "miniapp" | "pwa" | "admin" = "miniapp",
  ): Promise<void> {
    // End this browser's session only; clear replay for this client kind.
    const kinds =
      client === "pwa"
        ? (["tglogin"] as const)
        : client === "miniapp"
          ? (["initdata"] as const)
          : (["initdata", "tglogin"] as const);
    await this.replay.releaseByUserId(userId, [...kinds]);
    await this.signIn.signOut();
  }

  private async upsertUser(
    telegramId: number,
    username: string | undefined,
  ): Promise<string> {
    const existing = await this.db
      .select()
      .from(users)
      .where(eq(users.telegramId, telegramId))
      .limit(1);
    if (existing[0]) {
      await this.db
        .update(users)
        .set({
          ...(username !== undefined ? { telegramUsername: username || null } : {}),
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, existing[0].id));
      return existing[0].id;
    }
    const id = newId();
    await this.db.insert(users).values({
      id,
      telegramId,
      telegramUsername: username ?? null,
      lastLoginAt: new Date(),
      status: "active",
    });
    return id;
  }

  private async ensureSuperadmin(userId: string, telegramId: number): Promise<void> {
    const raw = this.config.get("SUPERADMIN_TELEGRAM_IDS", { infer: true });
    const ids = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n));
    if (!ids.includes(telegramId)) return;

    const existing = await this.db
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.userId, userId),
          eq(roles.role, "superadmin"),
          eq(roles.scopeType, "global"),
        ),
      )
      .limit(1);
    if (existing[0]) return;

    await this.db.insert(roles).values({
      id: newId(),
      userId,
      role: "superadmin",
      scopeType: "global",
      scopeId: null,
      grantedBy: null,
    });
  }

  private async hasActiveClientSession(
    userId: string,
    client: "miniapp" | "pwa",
  ): Promise<boolean> {
    const rows = await this.db
      .select()
      .from(authSessions)
      .where(
        and(
          eq(authSessions.userId, userId),
          eq(authSessions.client, client),
          isNull(authSessions.revokedAt),
        ),
      )
      .limit(1);
    const row = rows[0];
    return !!row && row.expiresAt.getTime() > Date.now();
  }
}
