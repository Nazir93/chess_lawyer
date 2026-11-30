import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { newId } from "../../../db/uuid.js";
import { outboxMessages } from "../../../db/schema/infra.js";
import { FailCounterStore } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { SettingsService } from "../../settings/index.js";
import {
  buildInviteDeepLinks,
  generateInviteCode,
  hashInviteCode,
} from "../domain/invite-code.js";
import {
  decideRedeem,
  effectiveInviteStatus,
  type InviteStatus,
} from "../domain/invite-status.js";
import {
  InviteStore,
  RedeemConflictError,
  type InviteRecord,
} from "../infra/invite.store.js";

type Br01 = { days: number };
type Br02 = { namedMaxUses: number; groupMaxUses: number };
type Br03 = { maxFails: number; windowHours: number };

const FAIL_SCOPE = "invite_redeem" as const;

@Injectable()
export class InvitesService {
  constructor(
    private readonly store: InviteStore,
    private readonly settings: SettingsService,
    private readonly fails: FailCounterStore,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  async issue(input: {
    kind: "named" | "group";
    intendedFor?: string | null;
    maxUses?: number;
    actorId: string;
  }) {
    const br01 = (await this.settings.getBusinessRule("BR01")) as Br01;
    const br02 = (await this.settings.getBusinessRule("BR02")) as Br02;
    const maxUses =
      input.kind === "named"
        ? br02.namedMaxUses
        : Math.min(Math.max(1, input.maxUses ?? br02.groupMaxUses), br02.groupMaxUses);
    const expiresAt = new Date(Date.now() + br01.days * 24 * 60 * 60 * 1000);
    const code = generateInviteCode();
    const codeHash = hashInviteCode(code, this.pepper());
    const row = await this.store.insert(
      {
        codeHash,
        kind: input.kind,
        intendedFor: input.intendedFor?.trim() || null,
        createdBy: input.actorId,
        expiresAt,
        maxUses,
      },
      async (tx, inserted) => {
        await this.audit.write(
          {
            actorId: input.actorId,
            action: AuditActions.INVITE_ISSUE,
            entityType: "invites",
            entityId: inserted.id,
            metadata: { kind: inserted.kind, maxUses: inserted.maxUses },
          },
          tx,
        );
      },
    );

    const links = buildInviteDeepLinks({
      code,
      appOrigin: this.config.get("APP_ORIGIN", { infer: true }),
      botUsername: this.config.get("TELEGRAM_BOT_USERNAME", { infer: true }),
    });

    return {
      id: row.id,
      kind: row.kind,
      intendedFor: row.intendedFor,
      expiresAt: row.expiresAt.toISOString(),
      maxUses: row.maxUses,
      status: row.status,
      code,
      startParam: links.startParam,
      appLink: links.appLink,
      telegramLink: links.telegramLink,
    };
  }

  async list(input: {
    status?: InviteStatus;
    kind?: "named" | "group";
    cursor?: string;
    limit?: number;
  }) {
    const limit = Math.min(input.limit ?? 50, 100);
    const cursorCreatedAt = input.cursor ? new Date(input.cursor) : undefined;
    const rows = await this.store.list({
      status: input.status,
      kind: input.kind,
      limit,
      cursorCreatedAt:
        cursorCreatedAt && !Number.isNaN(cursorCreatedAt.getTime())
          ? cursorCreatedAt
          : undefined,
    });
    const now = new Date();
    return {
      items: rows.map((r) => this.toPublic(r, now)),
      nextCursor: rows.length ? rows[rows.length - 1]!.createdAt.toISOString() : null,
    };
  }

  async revoke(id: string, actorId: string) {
    const updated = await this.store.revoke(id, new Date(), async (tx, row) => {
      await this.audit.write(
        {
          actorId,
          action: AuditActions.INVITE_REVOKE,
          entityType: "invites",
          entityId: row.id,
        },
        tx,
      );
    });
    if (!updated) {
      const existing = await this.store.findById(id);
      if (!existing) {
        throw new NotFoundException({
          code: "invite_not_found",
          message: "Invite not found",
        });
      }
      throw new ConflictException({
        code: "invite_not_active",
        message: "Invite is not active",
      });
    }
  }

  async listRedemptions(inviteId: string) {
    const invite = await this.store.findById(inviteId);
    if (!invite) {
      throw new NotFoundException({
        code: "invite_not_found",
        message: "Invite not found",
      });
    }
    const rows = await this.store.listRedemptions(inviteId);
    return {
      items: rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        redeemedAt: r.redeemedAt.toISOString(),
      })),
    };
  }

  async redeem(input: { code: string; userId: string; ip: string }) {
    await this.assertNotLocked(input.userId, input.ip);

    const codeHash = hashInviteCode(input.code, this.pepper());
    const row = await this.store.findByCodeHash(codeHash);
    if (!row) {
      await this.bumpFail(input.userId, input.ip);
      throw new UnauthorizedException({
        code: "invite_invalid",
        message: "Invite code is invalid",
      });
    }

    const already = await this.store.hasRedemption(row.id, input.userId);
    if (already) {
      // Idempotent success for the same user+invite (not a guessing attempt).
      return {
        inviteId: row.id,
        kind: row.kind,
        next: "application" as const,
      };
    }

    const decision = decideRedeem({
      row: {
        status: row.status,
        expiresAt: row.expiresAt,
        maxUses: row.maxUses,
        usedCount: row.usedCount,
        revokedAt: row.revokedAt,
      },
      alreadyRedeemedByUser: false,
    });
    if (!decision.ok) {
      await this.bumpFail(input.userId, input.ip);
      throw new UnauthorizedException({
        code: decision.code,
        message: decision.code,
      });
    }

    try {
      const result = await this.store.redeemAtomic({
        inviteId: row.id,
        userId: input.userId,
        after: async (tx, redeemed) => {
          await this.audit.write(
            {
              actorId: input.userId,
              action: AuditActions.INVITE_REDEEM,
              entityType: "invites",
              entityId: row.id,
              metadata: { redemptionId: redeemed.redemption.id },
            },
            tx,
          );
          await tx.insert(outboxMessages).values({
            id: newId(),
            topic: "invite.redeemed",
            payload: {
              inviteId: row.id,
              idempotencyKey: `invite.redeemed:${row.id}:${redeemed.redemption.id}`,
            },
          });
        },
      });
      if (!result) {
        await this.bumpFail(input.userId, input.ip);
        throw new UnauthorizedException({
          code: "invite_exhausted",
          message: "Invite has no uses left",
        });
      }

      await this.fails.reset({
        scope: FAIL_SCOPE,
        userKey: input.userId,
      });

      return {
        inviteId: row.id,
        kind: row.kind,
        next: "application" as const,
      };
    } catch (error) {
      if (error instanceof RedeemConflictError) {
        // Concurrent first redeem for this user; treat as idempotent success.
        return {
          inviteId: row.id,
          kind: row.kind,
          next: "application" as const,
        };
      }
      throw error;
    }
  }

  private toPublic(row: InviteRecord, now: Date) {
    return {
      id: row.id,
      kind: row.kind,
      intendedFor: row.intendedFor,
      expiresAt: row.expiresAt.toISOString(),
      maxUses: row.maxUses,
      usedCount: row.usedCount,
      status: effectiveInviteStatus(
        {
          status: row.status,
          expiresAt: row.expiresAt,
          maxUses: row.maxUses,
          usedCount: row.usedCount,
          revokedAt: row.revokedAt,
        },
        now,
      ),
      createdAt: row.createdAt.toISOString(),
    };
  }

  /** Public for applications unused-redemption gate (spec 0009). */
  async listRedemptionsForUser(userId: string) {
    const rows = await this.store.listRedemptionsForUser(userId);
    return rows.map((r) => ({
      id: r.id,
      inviteId: r.inviteId,
      redeemedAt: r.redeemedAt,
    }));
  }

  private pepper(): string {
    const pepper = this.config.get("INVITE_CODE_PEPPER", { infer: true });
    if (!pepper) {
      throw new ServiceUnavailableException({
        code: "invites_unavailable",
        message: "Invite pepper is not configured",
      });
    }
    return pepper;
  }

  private async assertNotLocked(userKey: string, ip: string): Promise<void> {
    const br03 = (await this.settings.getBusinessRule("BR03")) as Br03;
    const blocked = await this.fails.isBlocked({
      scope: FAIL_SCOPE,
      userKey,
      ip,
      maxFails: br03.maxFails,
    });
    if (blocked) {
      throw new HttpException(
        {
          code: "rate_limited",
          message: "Too many failed attempts; try again later",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async bumpFail(userKey: string, ip: string): Promise<void> {
    const br03 = (await this.settings.getBusinessRule("BR03")) as Br03;
    const { blocked } = await this.fails.recordFailure({
      scope: FAIL_SCOPE,
      userKey,
      ip,
      maxFails: br03.maxFails,
      windowSeconds: br03.windowHours * 3600,
    });
    if (blocked) {
      throw new HttpException(
        {
          code: "rate_limited",
          message: "Too many failed attempts; try again later",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
