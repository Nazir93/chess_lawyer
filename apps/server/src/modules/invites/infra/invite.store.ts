import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, gt, lte, lt, sql } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { inviteRedemptions, invites } from "../../../db/schema/invites.js";
import { newId } from "../../../db/uuid.js";
import type { InviteStatus } from "../domain/invite-status.js";

export type InviteRecord = typeof invites.$inferSelect;
export type RedemptionRecord = typeof inviteRedemptions.$inferSelect;

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

@Injectable()
export class InviteStore {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async insert(
    input: {
      codeHash: string;
      kind: "named" | "group";
      intendedFor: string | null;
      createdBy: string | null;
      expiresAt: Date;
      maxUses: number;
    },
    after?: (tx: Tx, row: InviteRecord) => Promise<void>,
  ): Promise<InviteRecord> {
    return this.db.transaction(async (tx) => {
      const id = newId();
      const createdAt = new Date();
      await tx.insert(invites).values({
        id,
        codeHash: input.codeHash,
        kind: input.kind,
        intendedFor: input.intendedFor,
        createdBy: input.createdBy,
        expiresAt: input.expiresAt,
        maxUses: input.maxUses,
        usedCount: 0,
        status: "active",
        revokedAt: null,
        createdAt,
      });
      const rows = await tx.select().from(invites).where(eq(invites.id, id)).limit(1);
      const row = rows[0]!;
      if (after) await after(tx, row);
      return row;
    });
  }

  async findById(id: string): Promise<InviteRecord | null> {
    const rows = await this.db
      .select()
      .from(invites)
      .where(eq(invites.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async findByCodeHash(codeHash: string): Promise<InviteRecord | null> {
    const rows = await this.db
      .select()
      .from(invites)
      .where(eq(invites.codeHash, codeHash))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Redemptions for a user, newest first (spec 0009 unused-invite gate). */
  async listRedemptionsForUser(userId: string): Promise<RedemptionRecord[]> {
    return this.db
      .select()
      .from(inviteRedemptions)
      .where(eq(inviteRedemptions.userId, userId))
      .orderBy(desc(inviteRedemptions.redeemedAt), desc(inviteRedemptions.id));
  }

  async list(input: {
    status?: InviteStatus;
    kind?: "named" | "group";
    limit: number;
    cursorCreatedAt?: Date;
    now?: Date;
  }): Promise<InviteRecord[]> {
    const now = input.now ?? new Date();
    const filters = [];
    if (input.status === "active") {
      filters.push(eq(invites.status, "active"));
      filters.push(gt(invites.expiresAt, now));
    } else if (input.status === "expired") {
      filters.push(and(eq(invites.status, "active"), lte(invites.expiresAt, now))!);
    } else if (input.status) {
      filters.push(eq(invites.status, input.status));
    }
    if (input.kind) filters.push(eq(invites.kind, input.kind));
    if (input.cursorCreatedAt) {
      filters.push(lt(invites.createdAt, input.cursorCreatedAt));
    }
    return this.db
      .select()
      .from(invites)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(invites.createdAt))
      .limit(input.limit);
  }

  async revoke(
    id: string,
    at: Date,
    after?: (tx: Tx, row: InviteRecord) => Promise<void>,
  ): Promise<InviteRecord | null> {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(invites)
        .set({ status: "revoked", revokedAt: at })
        .where(and(eq(invites.id, id), eq(invites.status, "active")))
        .returning();
      const row = updated[0];
      if (!row) return null;
      if (after) await after(tx, row);
      return row;
    });
  }

  async hasRedemption(inviteId: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: inviteRedemptions.id })
      .from(inviteRedemptions)
      .where(
        and(
          eq(inviteRedemptions.inviteId, inviteId),
          eq(inviteRedemptions.userId, userId),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async listRedemptions(inviteId: string): Promise<RedemptionRecord[]> {
    return this.db
      .select()
      .from(inviteRedemptions)
      .where(eq(inviteRedemptions.inviteId, inviteId))
      .orderBy(desc(inviteRedemptions.redeemedAt));
  }

  /**
   * Atomic redeem: bump used_count only while under max_uses, then insert redemption.
   * Returns null if capacity was already exhausted by a concurrent winner.
   */
  async redeemAtomic(input: {
    inviteId: string;
    userId: string;
    after?: (
      tx: Tx,
      result: { invite: InviteRecord; redemption: RedemptionRecord },
    ) => Promise<void>;
  }): Promise<{ invite: InviteRecord; redemption: RedemptionRecord } | null> {
    try {
      return await this.db.transaction(async (tx) => {
        const bumped = await tx
          .update(invites)
          .set({
            usedCount: sql`${invites.usedCount} + 1`,
          })
          .where(
            and(
              eq(invites.id, input.inviteId),
              eq(invites.status, "active"),
              sql`${invites.usedCount} < ${invites.maxUses}`,
            ),
          )
          .returning();
        const invite = bumped[0];
        if (!invite) return null;

        if (invite.usedCount >= invite.maxUses) {
          await tx
            .update(invites)
            .set({ status: "exhausted" })
            .where(eq(invites.id, invite.id));
          invite.status = "exhausted";
        }

        const redemptionId = newId();
        const redeemedAt = new Date();
        await tx.insert(inviteRedemptions).values({
          id: redemptionId,
          inviteId: input.inviteId,
          userId: input.userId,
          redeemedAt,
        });

        const result = {
          invite,
          redemption: {
            id: redemptionId,
            inviteId: input.inviteId,
            userId: input.userId,
            redeemedAt,
          },
        };
        if (input.after) await input.after(tx, result);
        return result;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new RedeemConflictError();
      }
      throw error;
    }
  }
}

export class RedeemConflictError extends Error {
  constructor() {
    super("invite_already_redeemed");
    this.name = "RedeemConflictError";
  }
}

function isUniqueViolation(error: unknown): boolean {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  if (code === "23505") return true;
  const cause =
    error && typeof error === "object" && "cause" in error
      ? (error as { cause: unknown }).cause
      : null;
  if (
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    String((cause as { code: unknown }).code) === "23505"
  ) {
    return true;
  }
  return false;
}
