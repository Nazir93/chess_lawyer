import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
  ConflictException,
} from "@nestjs/common";
import { SignInService } from "@nestjs/authentication";
import { and, eq, inArray } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { newId } from "../../../db/uuid.js";
import { profiles, erasureRequests } from "../../../db/schema/profiles.js";
import { RoleGrantService } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";
import { FilesService } from "../../files/index.js";
import { SettingsService } from "../../settings/index.js";
import {
  MEMBERSHIP_ERASURE_PORT,
  type MembershipErasurePort,
} from "./membership-erasure.port.js";
import { ProfileSeedService } from "./profile-seed.service.js";

const ANON_NAME = "Удалённый участник";

@Injectable()
export class ErasureFulfillService {
  private readonly logger = new Logger(ErasureFulfillService.name);

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
    private readonly settings: SettingsService,
    private readonly roles: RoleGrantService,
    private readonly files: FilesService,
    private readonly signIn: SignInService,
    private readonly profileSeed: ProfileSeedService,
    @Optional()
    @Inject(MEMBERSHIP_ERASURE_PORT)
    private readonly erasurePort?: MembershipErasurePort,
  ) {}

  async listOpen() {
    const rows = await this.db
      .select()
      .from(erasureRequests)
      .where(inArray(erasureRequests.status, ["requested", "in_progress"]));
    const userIds = rows.map((r) => r.userId);
    const names = await this.profileSeed.getDisplayNames(userIds);
    const items = [];
    for (const r of rows) {
      const membershipNumber =
        (await this.erasurePort?.findNumberByUserId(r.userId)) ?? null;
      items.push({
        id: r.id,
        userId: r.userId,
        displayName: names.get(r.userId) ?? "",
        membershipNumber,
        status: r.status as "requested" | "in_progress" | "done" | "rejected",
        requestedAt: r.requestedAt.toISOString(),
        dueAt: r.dueAt.toISOString(),
        rejectReason: r.rejectReason,
      });
    }
    return { items };
  }

  async patch(
    id: string,
    input: {
      status: "in_progress" | "done" | "rejected";
      rejectReason?: string;
    },
    actorId: string,
  ) {
    if (input.status === "rejected" && !input.rejectReason?.trim()) {
      throw new UnprocessableEntityException({
        code: "erasure_reject_reason_required",
        message: "rejectReason required",
      });
    }
    if (input.status !== "rejected" && input.rejectReason) {
      throw new UnprocessableEntityException({
        code: "erasure_reject_reason_forbidden",
        message: "rejectReason only for rejected",
      });
    }

    const existing = await this.db
      .select()
      .from(erasureRequests)
      .where(eq(erasureRequests.id, id))
      .limit(1);
    const row = existing[0];
    if (!row) {
      throw new NotFoundException({
        code: "erasure_not_found",
        message: "Erasure request not found",
      });
    }
    if (row.status === "done" || row.status === "rejected") {
      throw new ConflictException({
        code: "erasure_terminal",
        message: "Erasure request is terminal",
      });
    }

    if (input.status === "in_progress") {
      await this.db.transaction(async (tx) => {
        const [updated] = await tx
          .update(erasureRequests)
          .set({
            status: "in_progress",
            actorAdminId: actorId,
          })
          .where(
            and(
              eq(erasureRequests.id, id),
              inArray(erasureRequests.status, ["requested", "in_progress"]),
            ),
          )
          .returning();
        if (!updated) {
          throw new ConflictException({
            code: "erasure_conflict",
            message: "Could not update erasure request",
          });
        }
        await this.audit.write(
          {
            actorId,
            action: AuditActions.ERASURE_STATUS,
            entityType: "erasure_request",
            entityId: id,
            reason: "in_progress",
            metadata: { status: "in_progress" },
          },
          tx,
        );
      });
      await this.signIn.signOutEverywhere(row.userId);
      return { id, status: "in_progress" as const };
    }

    if (input.status === "rejected") {
      await this.db.transaction(async (tx) => {
        const [updated] = await tx
          .update(erasureRequests)
          .set({
            status: "rejected",
            actorAdminId: actorId,
            rejectReason: input.rejectReason!.trim(),
          })
          .where(
            and(
              eq(erasureRequests.id, id),
              inArray(erasureRequests.status, ["requested", "in_progress"]),
            ),
          )
          .returning();
        if (!updated) {
          throw new ConflictException({
            code: "erasure_conflict",
            message: "Could not update erasure request",
          });
        }
        await this.audit.write(
          {
            actorId,
            action: AuditActions.ERASURE_STATUS,
            entityType: "erasure_request",
            entityId: id,
            reason: input.rejectReason!.trim(),
            metadata: { status: "rejected" },
          },
          tx,
        );
      });
      return { id, status: "rejected" as const };
    }

    if (await this.roles.userHasGlobalAdminRole(row.userId)) {
      throw new ConflictException({
        code: "erasure_has_admin_role",
        message: "Revoke admin roles before erasure",
      });
    }
    if (!this.erasurePort) {
      throw new InternalServerErrorException({
        code: "erasure_port_unbound",
        message: "Membership erasure port is not configured",
      });
    }

    const profile = await this.db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, row.userId))
      .limit(1);
    const avatarId = profile[0]?.avatarFileId ?? null;

    await this.db.transaction(async (tx) => {
      await tx
        .update(profiles)
        .set({
          displayName: ANON_NAME,
          avatarFileId: null,
          about: null,
          profession: null,
          specialization: null,
          externalRating: null,
          externalRatingUrl: null,
          visibilityFlags: { showInCatalog: false },
          notificationPrefs: {},
          updatedAt: new Date(),
        })
        .where(eq(profiles.userId, row.userId));

      await this.roles.revokeAllOrganizerGrants(row.userId, tx);
      await this.erasurePort!.terminateForErasure({
        userId: row.userId,
        actorId,
        tx,
      });

      const [updated] = await tx
        .update(erasureRequests)
        .set({
          status: "done",
          actorAdminId: actorId,
        })
        .where(
          and(
            eq(erasureRequests.id, id),
            inArray(erasureRequests.status, ["requested", "in_progress"]),
          ),
        )
        .returning();
      if (!updated) {
        throw new ConflictException({
          code: "erasure_conflict",
          message: "Could not update erasure request",
        });
      }
      await this.audit.write(
        {
          actorId,
          action: AuditActions.ERASURE_STATUS,
          entityType: "erasure_request",
          entityId: id,
          reason: "done",
          metadata: { status: "done" },
        },
        tx,
      );
    });

    if (avatarId) {
      try {
        await this.files.softDelete(avatarId, actorId);
      } catch (error) {
        this.logger.warn(
          {
            erasureId: id,
            userId: row.userId,
            avatarId,
            step: "softDelete",
            error: error instanceof Error ? error.message : String(error),
          },
          "erasure post-commit avatar softDelete failed; status stays done",
        );
      }
    }
    try {
      await this.signIn.signOutEverywhere(row.userId);
    } catch (error) {
      this.logger.warn(
        {
          erasureId: id,
          userId: row.userId,
          step: "signOutEverywhere",
          error: error instanceof Error ? error.message : String(error),
        },
        "erasure post-commit session revoke failed; status stays done",
      );
    }

    return { id, status: "done" as const };
  }

  async createRequest(userId: string) {
    const open = await this.db
      .select()
      .from(erasureRequests)
      .where(
        and(
          eq(erasureRequests.userId, userId),
          inArray(erasureRequests.status, ["requested", "in_progress"]),
        ),
      )
      .limit(1);
    if (open[0]) {
      return {
        id: open[0].id,
        status: open[0].status,
        dueAt: open[0].dueAt.toISOString(),
      };
    }

    const br14 = (await this.settings.getBusinessRule("BR14")) as {
      fulfillWithinDays: number;
    };
    const id = newId();
    const requestedAt = new Date();
    const dueAt = new Date(
      requestedAt.getTime() + br14.fulfillWithinDays * 24 * 60 * 60 * 1000,
    );
    await this.db.transaction(async (tx) => {
      await tx.insert(erasureRequests).values({
        id,
        userId,
        status: "requested",
        requestedAt,
        dueAt,
      });
      await this.audit.write(
        {
          actorId: userId,
          action: AuditActions.ERASURE_REQUEST,
          entityType: "erasure_request",
          entityId: id,
        },
        tx,
      );
    });
    return { id, status: "requested" as const, dueAt: dueAt.toISOString() };
  }
}
