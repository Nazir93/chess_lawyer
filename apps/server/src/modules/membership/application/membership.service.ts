import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SessionService } from "@nestjs/authentication";
import { ConfigService } from "@nestjs/config";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { SettingsService } from "../../settings/index.js";
import {
  assertMembershipTransition,
  type MembershipStatusAction,
} from "../domain/status.js";
import { MembershipStore, type MembershipRecord } from "../infra/membership.store.js";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import type { AppEnv } from "../../../env.js";

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export type GrantOnApproveInput = {
  userId: string;
  applicationId: string;
  actorId: string;
  tx: Tx;
};

@Injectable()
export class MembershipService {
  constructor(
    private readonly store: MembershipStore,
    private readonly settings: SettingsService,
    private readonly audit: AuditWriter,
    private readonly sessions: SessionService,
    private readonly config: ConfigService<AppEnv, true>,
    @Inject(DB) private readonly db: AppDatabase,
  ) {}

  /**
   * Demo seed only (spec 0032): grant active membership outside the invite path.
   * Refuses unless APP_ENV is local or staging.
   */
  async ensureGrantedForDemo(input: {
    userId: string;
    actorId: string;
  }): Promise<MembershipRecord> {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    if (appEnv !== "local" && appEnv !== "staging") {
      throw new ForbiddenException({
        code: "demo_seed_forbidden",
        message: "Demo membership grant allowed only on local/staging",
      });
    }
    return this.db.transaction(async (tx) =>
      this.grantOnApprove({
        userId: input.userId,
        applicationId: `demo-seed:${input.userId}`,
        actorId: input.actorId,
        tx,
      }),
    );
  }

  /**
   * Idempotent grant inside caller's transaction (applications.approve).
   */
  async grantOnApprove(input: GrantOnApproveInput): Promise<MembershipRecord> {
    const existing = await this.store.findByUserId(input.userId, input.tx);
    if (existing) return existing;

    const br13 = (await this.settings.getBusinessRule("BR13")) as {
      prefix: string;
      pad: number;
    };
    const prefix = br13.prefix || "LCC-";
    const pad = br13.pad > 0 ? br13.pad : 4;

    const row = await this.store.insertGrant(
      { userId: input.userId, prefix, pad },
      input.tx,
    );
    await this.audit.write(
      {
        actorId: input.actorId,
        action: AuditActions.MEMBERSHIP_GRANT,
        entityType: "memberships",
        entityId: row.id,
        metadata: {
          membershipId: row.id,
          number: row.number,
          applicationId: input.applicationId,
        },
      },
      input.tx,
    );
    return row;
  }

  async listAllForExport(): Promise<MembershipRecord[]> {
    return this.store.listAllOrderedByNumber();
  }

  async findByUserIdAny(userId: string): Promise<MembershipRecord | null> {
    return this.store.findByUserId(userId);
  }

  async findNumberByUserId(userId: string): Promise<string | null> {
    const row = await this.store.findByUserId(userId);
    return row?.number ?? null;
  }

  /**
   * Erasure path: terminate without member-facing notify; shares caller txn.
   * No-op when membership missing or already terminated.
   */
  async terminateForErasure(input: {
    userId: string;
    actorId: string;
    tx: Tx;
  }): Promise<void> {
    const current = await this.store.findByUserId(input.userId, input.tx);
    if (!current || current.status === "terminated") return;
    const endDate = new Date().toISOString().slice(0, 10);
    await this.store.updateStatus(
      {
        id: current.id,
        status: "terminated",
        endDate,
        outbox: {
          topic: "membership.terminated",
          payload: {
            membershipId: current.id,
            userId: current.userId,
            number: current.number,
            from: current.status,
            to: "terminated",
            reason: "erasure",
            actorId: input.actorId,
            skipMemberNotify: true,
          },
        },
      },
      input.tx,
    );
    await this.audit.write(
      {
        actorId: input.actorId,
        action: AuditActions.MEMBERSHIP_TERMINATE,
        entityType: "memberships",
        entityId: current.id,
        metadata: {
          reason: "erasure",
          from: current.status,
          to: "terminated",
          userId: current.userId,
        },
      },
      input.tx,
    );
  }

  /** Public read for other modules (events register). */
  async findActiveByUserId(userId: string): Promise<MembershipRecord | null> {
    const row = await this.store.findByUserId(userId);
    if (!row || row.status !== "active") return null;
    return row;
  }

  async findActiveByNumber(number: string): Promise<MembershipRecord | null> {
    const row = await this.store.findByNumber(number);
    if (!row || row.status !== "active") return null;
    return row;
  }

  async findUserIdByMembershipId(membershipId: string): Promise<string | null> {
    const row = await this.store.findById(membershipId);
    return row?.userId ?? null;
  }

  async findActiveIdByUserId(userId: string): Promise<string | null> {
    const row = await this.store.findByUserId(userId);
    if (!row || row.status !== "active") return null;
    return row.id;
  }

  async findIdByUserId(userId: string): Promise<string | null> {
    const row = await this.store.findByUserId(userId);
    return row?.id ?? null;
  }

  /** Active members for club rating table (ids only; rating sorts). */
  async listActiveBasics(): Promise<
    Array<{ id: string; userId: string; number: string }>
  > {
    const rows = await this.store.listAdmin({ status: "active", limit: 1000 });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      number: r.number,
    }));
  }

  async countActive(): Promise<number> {
    return this.store.countByStatus("active");
  }

  async listActiveUserIds(input: {
    cursorUserId?: string | null;
    limit: number;
  }): Promise<string[]> {
    return this.store.listActiveUserIds(input);
  }

  async getHomeForUser(userId: string, displayName: string | null) {
    const row = await this.store.findByUserId(userId);
    if (!row || row.status !== "active") {
      throw new ForbiddenException({
        code: "home_forbidden",
        message: "Home is available to active members only",
      });
    }
    const name = displayName?.trim() || row.number;
    return {
      displayName: name,
      membershipNumber: row.number,
      membershipId: row.id,
      membershipStatus: row.status,
      honorary: row.honorary,
      sections: {
        upcomingEvents: [] as [],
        myRating: null,
        recentResults: null,
        announcements: [] as [],
      },
    };
  }

  async listAdmin(input: {
    status?: MembershipRecord["status"];
    limit: number;
    cursor?: string | null;
  }) {
    let cursorStartDate: string | null = null;
    let cursorId: string | undefined;
    if (input.cursor) {
      const [datePart, idPart] = input.cursor.split("|");
      if (datePart && idPart) {
        cursorStartDate = datePart;
        cursorId = idPart;
      }
    }
    const rows = await this.store.listAdmin({
      status: input.status,
      limit: input.limit + 1,
      cursorStartDate,
      cursorId,
    });
    const hasMore = rows.length > input.limit;
    const page = hasMore ? rows.slice(0, input.limit) : rows;
    const nextCursor = hasMore
      ? `${page[page.length - 1]!.startDate}|${page[page.length - 1]!.id}`
      : null;
    return { items: page, nextCursor };
  }

  async getAdmin(id: string) {
    const row = await this.store.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    return row;
  }

  async updateAdminNote(input: {
    membershipId: string;
    adminNote: string | null;
    actorId: string;
  }) {
    const current = await this.store.findById(input.membershipId);
    if (!current) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    const row = await this.store.updateAdminNote(input.membershipId, input.adminNote);
    if (!row) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    await this.audit.write({
      actorId: input.actorId,
      action: AuditActions.MEMBERSHIP_NOTE,
      entityType: "memberships",
      entityId: input.membershipId,
      metadata: {
        changed: current.adminNote !== input.adminNote,
      },
    });
    return row;
  }

  async changeStatus(input: {
    membershipId: string;
    action: MembershipStatusAction;
    reason: string;
    actorId: string;
  }) {
    const reason = input.reason.trim();
    if (reason.length < 3) {
      throw new BadRequestException({
        code: "membership_reason_required",
        message: "Reason required (min 3 characters)",
      });
    }
    const current = await this.store.findById(input.membershipId);
    if (!current) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    const gate = assertMembershipTransition(current.status, input.action);
    if (!gate.ok) {
      throw new ConflictException({
        code: gate.code,
        message: "Invalid membership status transition",
      });
    }

    const topic =
      input.action === "suspend"
        ? "membership.suspended"
        : input.action === "terminate"
          ? "membership.terminated"
          : "membership.restored";
    const auditAction =
      input.action === "suspend"
        ? AuditActions.MEMBERSHIP_SUSPEND
        : input.action === "terminate"
          ? AuditActions.MEMBERSHIP_TERMINATE
          : AuditActions.MEMBERSHIP_RESTORE;
    const endDate =
      gate.to === "terminated"
        ? new Date().toISOString().slice(0, 10)
        : gate.to === "active"
          ? null
          : current.endDate;

    const updated = await this.db.transaction(async (tx) => {
      const row = await this.store.updateStatus(
        {
          id: current.id,
          status: gate.to,
          endDate,
          outbox: {
            topic,
            payload: {
              membershipId: current.id,
              userId: current.userId,
              number: current.number,
              from: current.status,
              to: gate.to,
              reason,
              actorId: input.actorId,
            },
          },
        },
        tx,
      );
      if (!row) {
        throw new NotFoundException({
          code: "membership_not_found",
          message: "Membership not found",
        });
      }
      await this.audit.write(
        {
          actorId: input.actorId,
          action: auditAction,
          entityType: "memberships",
          entityId: current.id,
          metadata: {
            reason,
            from: current.status,
            to: gate.to,
            userId: current.userId,
          },
        },
        tx,
      );
      return row;
    });

    await this.sessions.revokeAll(current.userId);
    await this.audit.write({
      actorId: input.actorId,
      action: AuditActions.SESSION_REVOKE,
      entityType: "users",
      entityId: current.userId,
      metadata: { reason: "membership_status", action: input.action },
    });

    return updated;
  }
}
