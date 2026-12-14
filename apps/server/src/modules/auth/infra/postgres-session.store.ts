import { Inject, Injectable } from "@nestjs/common";
import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from "@nestjs/authentication";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { authSessions } from "../../../db/schema/auth.js";
import { newId } from "../../../db/uuid.js";
import { SettingsService } from "../../settings/index.js";

type AuthClient = "miniapp" | "pwa" | "admin";

@Injectable()
export class PostgresSessionStore implements SessionStore {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly settings: SettingsService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const rows = await this.db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.tokenHash, id), isNull(authSessions.revokedAt)))
      .limit(1);
    const row = rows[0];
    if (!row) return undefined;
    return {
      id: row.tokenHash,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      lastActiveAt: row.lastSeenAt ?? row.createdAt,
      metadata: { client: row.client, rowId: row.id },
    };
  }

  async createSession(record: SessionRecord): Promise<void> {
    const client = resolveClient(record.metadata);
    let expiresAt = record.expiresAt;
    if (client === "admin") {
      const br06 = (await this.settings.getBusinessRule("BR06")) as {
        absoluteHours: number;
        idleMinutes: number;
      };
      const absoluteMs = br06.absoluteHours * 3600 * 1000;
      const capped = new Date(record.createdAt.getTime() + absoluteMs);
      if (capped.getTime() < expiresAt.getTime()) {
        expiresAt = capped;
      }
    }

    // One active session per (user, client): revoke prior + insert in one txn
    // to avoid races on auth_sessions_active_user_client_uidx.
    await this.db.transaction(async (tx) => {
      await tx
        .update(authSessions)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(authSessions.userId, record.userId),
            eq(authSessions.client, client),
            isNull(authSessions.revokedAt),
          ),
        );

      await tx.insert(authSessions).values({
        id: newId(),
        userId: record.userId,
        client,
        tokenHash: record.id,
        createdAt: record.createdAt,
        expiresAt,
        lastSeenAt: record.lastActiveAt,
        revokedAt: null,
      });
    });

    // Opportunistic cleanup of expired rows.
    await this.db.delete(authSessions).where(lt(authSessions.expiresAt, new Date()));
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .update(authSessions)
      .set({ lastSeenAt: lastActiveAt })
      .where(
        and(
          eq(authSessions.tokenHash, id),
          isNull(authSessions.revokedAt),
          sql`(${authSessions.lastSeenAt} is null or ${authSessions.lastSeenAt} < ${lastActiveAt})`,
        ),
      );
  }

  async deleteSession(id: string): Promise<boolean> {
    const updated = await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.tokenHash, id), isNull(authSessions.revokedAt)))
      .returning({ tokenHash: authSessions.tokenHash });
    return updated.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    // Soft revoke must disappear from this list: SessionService.revokeAll
    // keeps deleting until listUserSessions is empty.
    const rows = await this.db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
    return rows.map((row) => ({
      id: row.tokenHash,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      lastActiveAt: row.lastSeenAt ?? row.createdAt,
      metadata: {
        client: row.client,
        rowId: row.id,
      },
    }));
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
  }
}

function resolveClient(metadata: Record<string, unknown> | undefined): AuthClient {
  const raw = metadata?.client;
  if (raw === "admin" || raw === "pwa" || raw === "miniapp") return raw;
  return "miniapp";
}
