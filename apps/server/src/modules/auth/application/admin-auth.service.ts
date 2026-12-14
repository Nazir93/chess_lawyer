import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SessionService } from "@nestjs/authentication";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { AppEnv } from "../../../env.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { roles } from "../../../db/schema/access.js";
import { users } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";
import { FailCounterStore, PrincipalLoader } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { SettingsService } from "../../settings/index.js";
import { principalCanAccessAdminClient } from "../domain/admin-role.js";
import {
  DUMMY_ADMIN_PASSWORD_HASH,
  hashAdminPassword,
  verifyAdminPassword,
} from "../domain/admin-password.js";
import {
  consumeBackupCode,
  generateBackupCodes,
  hashBackupCodes,
  parseBackupHashes,
  serializeBackupHashes,
} from "../domain/backup-codes.js";
import {
  decryptSecret,
  encryptSecret,
  parseMfaEncryptionKey,
} from "../domain/mfa-crypto.js";
import { buildOtpauthUrl, createTotpSecret, verifyTotpCode } from "../domain/totp.js";
import {
  type TelegramLoginPayload,
  verifyTelegramLogin,
} from "../domain/verify-telegram-login.js";
import {
  adminCookieName,
  clearAdminSessionCookie,
  readNamedCookie,
  serializeAdminSessionCookie,
} from "../infra/admin-cookie.js";
import { AdminCredentialsStore } from "../infra/admin-credentials.store.js";
import { AdminMfaStore } from "../infra/admin-mfa.store.js";
import { AdminTokenStore } from "../infra/admin-token.store.js";
import { InitDataReplayStore } from "../infra/initdata-replay.store.js";

type Br03 = { maxFails: number; windowHours: number };
type Br04 = { maxAgeHours: number };
type Br06 = { absoluteHours: number; idleMinutes: number };

/** Match @nestjs/authentication crypto.util.sha256 (base64url). */
function sha256Token(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function rateLimited(): never {
  throw new HttpException(
    {
      code: "rate_limited",
      message: "Too many failed attempts; try again later",
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

@Injectable()
export class AdminAuthService implements OnModuleInit {
  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly settings: SettingsService,
    private readonly principals: PrincipalLoader,
    private readonly tokens: AdminTokenStore,
    private readonly mfaStore: AdminMfaStore,
    private readonly credentials: AdminCredentialsStore,
    private readonly fails: FailCounterStore,
    private readonly audit: AuditWriter,
    private readonly sessions: SessionService,
    private readonly replay: InitDataReplayStore,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bootstrapAdminPasswordIfConfigured();
  }

  async loginPassword(loginRaw: string, password: string, ip: string) {
    await this.assertNotLocked(null, ip);

    const login = loginRaw.trim().toLowerCase();
    const row = login ? await this.credentials.findByLogin(login) : null;
    const hash = row?.passwordHash ?? DUMMY_ADMIN_PASSWORD_HASH;
    const passwordOk = await verifyAdminPassword(password, hash);

    if (!row || !passwordOk) {
      await this.bumpFail(null, ip);
      throw new UnauthorizedException({
        code: "login_invalid",
        message: "Invalid login or password",
      });
    }

    const principal = await this.principals.loadByUserId(row.userId);
    if (principal.base === "blocked") {
      throw new ForbiddenException({
        code: "account_blocked",
        message: "Account is blocked",
      });
    }
    if (!principalCanAccessAdminClient(principal)) {
      throw new ForbiddenException({
        code: "admin_forbidden",
        message: "Admin or organizer role required",
      });
    }

    await this.db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, row.userId));

    return this.issueMfaChallenge(row.userId);
  }

  async loginTelegram(payload: TelegramLoginPayload, ip: string) {
    await this.assertNotLocked(null, ip);

    const botToken = this.config.get("TELEGRAM_BOT_TOKEN", { infer: true });
    if (!botToken) {
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "Bot token is not configured",
      });
    }

    const br04 = (await this.settings.getBusinessRule("BR04")) as Br04;
    const maxAgeSeconds = br04.maxAgeHours * 3600;
    const nowSeconds = Math.floor(Date.now() / 1000);

    const verified = verifyTelegramLogin(payload, {
      botToken,
      maxAgeSeconds,
      nowSeconds,
    });
    if (!verified.ok) {
      await this.bumpFail(null, ip);
      throw new UnauthorizedException({
        code: verified.code,
        message:
          verified.code === "login_stale"
            ? "Telegram login data is stale; sign in again"
            : "Invalid Telegram login data",
      });
    }

    const remainingTtl = Math.max(1, verified.authDate + maxAgeSeconds - nowSeconds);
    const kind = "adminlogin" as const;
    const begin = await this.replay.tryBegin(verified.hash, remainingTtl, kind);
    if (begin === "exists") {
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
      if (!principalCanAccessAdminClient(principal)) {
        await this.replay.release(verified.hash, kind);
        throw new ForbiddenException({
          code: "admin_forbidden",
          message: "Admin or organizer role required",
        });
      }

      await this.replay.bindUser(verified.hash, userId, remainingTtl, kind);

      return this.issueMfaChallenge(userId);
    } catch (error) {
      await this.replay.release(verified.hash, kind).catch(() => undefined);
      throw error;
    }
  }

  private async issueMfaChallenge(userId: string) {
    const enrolled = await this.mfaStore.findByUserId(userId);
    if (!enrolled) {
      const enrollmentToken = await this.tokens.issueToken("enroll", userId);
      return {
        status: "mfa_enrollment_required" as const,
        enrollmentToken,
      };
    }

    const mfaToken = await this.tokens.issueToken("mfa", userId);
    return { status: "mfa_required" as const, mfaToken };
  }

  private async bootstrapAdminPasswordIfConfigured(): Promise<void> {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    if (appEnv !== "local" && appEnv !== "staging") return;

    const loginRaw = this.config.get("ADMIN_BOOTSTRAP_LOGIN", { infer: true });
    const password = this.config.get("ADMIN_BOOTSTRAP_PASSWORD", { infer: true });
    if (!loginRaw?.trim() || !password) return;

    const telegramIds = this.superadminTelegramIds();
    const telegramId = telegramIds[0];
    if (telegramId === undefined) return;

    const userId = await this.upsertUser(telegramId, undefined);
    await this.ensureSuperadmin(userId, telegramId);
    const login = loginRaw.trim().toLowerCase();
    const passwordHash = await hashAdminPassword(password);
    await this.credentials.upsert({ userId, login, passwordHash });
  }

  private superadminTelegramIds(): number[] {
    const raw = this.config.get("SUPERADMIN_TELEGRAM_IDS", { infer: true });
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n));
  }

  async setupStart(enrollmentToken: string) {
    const userId = await this.tokens.peek("enroll", enrollmentToken);
    if (!userId) {
      throw new UnauthorizedException({
        code: "enrollment_invalid",
        message: "Enrollment token is invalid or expired",
      });
    }
    const existing = await this.mfaStore.findByUserId(userId);
    if (existing) {
      throw new ForbiddenException({
        code: "mfa_already_enrolled",
        message: "MFA is already enrolled",
      });
    }

    const secret = createTotpSecret();
    await this.tokens.put("pending_secret", enrollmentToken, secret);

    const user = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const label =
      user[0]?.telegramUsername ?? (user[0] ? String(user[0].telegramId) : userId);

    return {
      otpauthUrl: buildOtpauthUrl(secret, label),
      secret,
    };
  }

  async setupConfirm(enrollmentToken: string, code: string, ip: string) {
    await this.assertNotLocked(null, ip);

    const userId = await this.tokens.peek("enroll", enrollmentToken);
    if (!userId) {
      throw new UnauthorizedException({
        code: "enrollment_invalid",
        message: "Enrollment token is invalid or expired",
      });
    }

    const secret = await this.tokens.peek("pending_secret", enrollmentToken);
    if (!secret) {
      throw new UnauthorizedException({
        code: "enrollment_invalid",
        message: "Start MFA setup before confirming",
      });
    }

    const ok = await verifyTotpCode(secret, code);
    if (!ok) {
      await this.bumpFail(userId, ip);
      await this.audit.write({
        actorId: userId,
        action: AuditActions.ADMIN_MFA_FAIL,
        entityType: "users",
        entityId: userId,
        metadata: { stage: "enroll_confirm" },
      });
      throw new UnauthorizedException({
        code: "mfa_invalid",
        message: "Invalid authenticator code",
      });
    }

    const key = this.encryptionKey();
    const pepper = this.backupPepper();
    const backupCodes = generateBackupCodes();
    const hashes = hashBackupCodes(backupCodes, pepper);

    const existing = await this.mfaStore.findByUserId(userId);
    if (existing) {
      throw new ForbiddenException({
        code: "mfa_already_enrolled",
        message: "MFA is already enrolled",
      });
    }

    await this.mfaStore.insert({
      userId,
      totpSecretEncrypted: encryptSecret(secret, key),
      backupCodesHash: serializeBackupHashes(hashes),
    });

    await this.tokens.consume("enroll", enrollmentToken);
    await this.tokens.consume("pending_secret", enrollmentToken);

    const mfaToken = await this.tokens.issueToken("mfa", userId);

    await this.audit.write({
      actorId: userId,
      action: AuditActions.ADMIN_MFA_ENROLL,
      entityType: "admin_mfa",
      entityId: userId,
    });

    await this.fails.reset({
      scope: "admin_mfa",
      userKey: userId,
      ip,
    });

    return { backupCodes, mfaToken };
  }

  async verifyMfa(mfaToken: string, code: string, ip: string) {
    await this.assertNotLocked(null, ip);

    const userId = await this.tokens.peek("mfa", mfaToken);
    if (!userId) {
      throw new UnauthorizedException({
        code: "mfa_token_invalid",
        message: "MFA token is invalid or expired",
      });
    }

    await this.assertNotLocked(userId, ip);

    const row = await this.mfaStore.findByUserId(userId);
    if (!row) {
      throw new UnauthorizedException({
        code: "mfa_not_enrolled",
        message: "MFA is not enrolled",
      });
    }

    const cleaned = code.replace(/[\s-]/g, "");
    let verified = false;

    if (/^\d{6}$/.test(cleaned)) {
      const secret = decryptSecret(row.totpSecretEncrypted, this.encryptionKey());
      verified = await verifyTotpCode(secret, cleaned);
    } else {
      const pepper = this.backupPepper();
      const hashes = parseBackupHashes(row.backupCodesHash);
      const remaining = consumeBackupCode(hashes, cleaned, pepper);
      if (remaining) {
        await this.mfaStore.updateBackupHashes(
          userId,
          serializeBackupHashes(remaining),
        );
        verified = true;
      }
    }

    if (!verified) {
      await this.bumpFail(userId, ip);
      await this.audit.write({
        actorId: userId,
        action: AuditActions.ADMIN_MFA_FAIL,
        entityType: "users",
        entityId: userId,
        metadata: { stage: "verify" },
      });
      throw new UnauthorizedException({
        code: "mfa_invalid",
        message: "Invalid MFA code",
      });
    }

    await this.tokens.consume("mfa", mfaToken);

    const br06 = (await this.settings.getBusinessRule("BR06")) as Br06;
    const absoluteMs = br06.absoluteHours * 3600 * 1000;
    const issued = await this.sessions.create(userId, {
      mfa: "verified",
      metadata: {
        client: "admin",
        absoluteHours: br06.absoluteHours,
        idleMinutes: br06.idleMinutes,
      },
    });

    // Cookie Max-Age matches BR06; store clamps expiresAt on create.
    const maxAge = Math.round(absoluteMs / 1000);
    const secure = Boolean(this.config.get("SESSION_COOKIE_SECURE", { infer: true }));
    const setCookie = serializeAdminSessionCookie(issued.token, maxAge, secure);

    await this.audit.write({
      actorId: userId,
      action: AuditActions.ADMIN_SIGN_IN,
      entityType: "auth_sessions",
      entityId: issued.session.id,
      metadata: { client: "admin" },
    });
    await this.fails.reset({
      scope: "admin_mfa",
      userKey: userId,
      ip,
    });

    const principal = await this.principals.loadByUserId(userId);
    return {
      userId,
      roles: principal.roles.map((r) => ({
        role: r.role,
        scopeType: r.scopeType,
        scopeId: r.scopeId,
      })),
      setCookie,
    };
  }

  async logout(
    userId: string,
    cookieHeader: string | undefined,
  ): Promise<{ setCookie: string }> {
    const secure = Boolean(this.config.get("SESSION_COOKIE_SECURE", { infer: true }));
    const token = readNamedCookie(cookieHeader, adminCookieName(secure));
    if (token) {
      await this.sessions.discard(sha256Token(token));
    }

    await this.audit.write({
      actorId: userId,
      action: AuditActions.ADMIN_SIGN_OUT,
      entityType: "users",
      entityId: userId,
      metadata: { client: "admin" },
    });

    return { setCookie: clearAdminSessionCookie(secure) };
  }

  async sessionProbe(userId: string) {
    const principal = await this.principals.loadByUserId(userId);
    return {
      userId,
      roles: principal.roles.map((r) => ({
        role: r.role,
        scopeType: r.scopeType,
        scopeId: r.scopeId,
      })),
    };
  }

  private encryptionKey(): Buffer {
    const raw = this.config.get("MFA_ENCRYPTION_KEY", { infer: true });
    if (!raw) {
      throw new ServiceUnavailableException({
        code: "auth_unavailable",
        message: "MFA encryption key is not configured",
      });
    }
    return parseMfaEncryptionKey(raw);
  }

  private backupPepper(): string {
    return this.config.get("MFA_ENCRYPTION_KEY", { infer: true }) || "pepper";
  }

  private async assertNotLocked(userKey: string | null, ip: string): Promise<void> {
    const br03 = (await this.settings.getBusinessRule("BR03")) as Br03;
    const blocked = await this.fails.isBlocked({
      scope: "admin_mfa",
      userKey,
      ip,
      maxFails: br03.maxFails,
    });
    if (blocked) rateLimited();
  }

  private async bumpFail(userKey: string | null, ip: string): Promise<void> {
    const br03 = (await this.settings.getBusinessRule("BR03")) as Br03;
    const windowSeconds = br03.windowHours * 3600;
    const { blocked } = await this.fails.recordFailure({
      scope: "admin_mfa",
      userKey,
      ip,
      maxFails: br03.maxFails,
      windowSeconds,
    });
    if (blocked) rateLimited();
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
          telegramUsername: username ?? null,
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
    const ids = this.superadminTelegramIds();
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
}
