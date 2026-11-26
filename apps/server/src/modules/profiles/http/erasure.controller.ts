import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser, SignInService } from "@nestjs/authentication";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { erasureRequests } from "../../../db/schema/profiles.js";
import { newId } from "../../../db/uuid.js";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { AuditActions, AuditWriter } from "../../audit/index.js";

const FULFILL_WITHIN_DAYS = 30;

const patchSchema = z.object({
  status: z.enum(["in_progress", "done", "rejected"]),
  rejectReason: z.string().min(1).optional(),
});

@Controller()
export class ErasureController {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly audit: AuditWriter,
    private readonly signIn: SignInService,
  ) {}

  @Post("v1/me/erasure-request")
  @Can(MatrixPolicy, "welcome")
  async request(@CurrentUser() user: AuthUser) {
    const open = await this.db
      .select()
      .from(erasureRequests)
      .where(
        and(
          eq(erasureRequests.userId, user.id),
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

    const id = newId();
    const requestedAt = new Date();
    const dueAt = new Date(
      requestedAt.getTime() + FULFILL_WITHIN_DAYS * 24 * 60 * 60 * 1000,
    );
    await this.db.transaction(async (tx) => {
      await tx.insert(erasureRequests).values({
        id,
        userId: user.id,
        status: "requested",
        requestedAt,
        dueAt,
      });
      await this.audit.write(
        {
          actorId: user.id,
          action: AuditActions.ERASURE_REQUEST,
          entityType: "erasure_request",
          entityId: id,
        },
        tx,
      );
    });
    return { id, status: "requested", dueAt: dueAt.toISOString() };
  }

  @Get("v1/admin/erasure-requests")
  @Can(MatrixPolicy, "membershipSuspend")
  async listAdmin(@CurrentUser() user: AuthUser) {
    if (user.client !== "admin") {
      return [];
    }
    const rows = await this.db.select().from(erasureRequests);
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      status: r.status,
      requestedAt: r.requestedAt.toISOString(),
      dueAt: r.dueAt.toISOString(),
      rejectReason: r.rejectReason,
    }));
  }

  @Patch("v1/admin/erasure-requests/:id")
  @Can(MatrixPolicy, "membershipSuspend")
  async patchAdmin(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() raw: unknown,
  ) {
    if (user.client !== "admin") {
      throw new NotFoundException();
    }
    const body = patchSchema.parse(raw);
    const existing = await this.db
      .select()
      .from(erasureRequests)
      .where(eq(erasureRequests.id, id))
      .limit(1);
    if (!existing[0]) throw new NotFoundException();

    await this.db.transaction(async (tx) => {
      await tx
        .update(erasureRequests)
        .set({
          status: body.status,
          actorAdminId: user.id,
          rejectReason: body.rejectReason ?? null,
        })
        .where(eq(erasureRequests.id, id));
      await this.audit.write(
        {
          actorId: user.id,
          action: AuditActions.ERASURE_STATUS,
          entityType: "erasure_request",
          entityId: id,
          reason: body.rejectReason ?? body.status,
          metadata: { status: body.status },
        },
        tx,
      );
    });

    if (body.status === "in_progress") {
      await this.signIn.signOutEverywhere(existing[0].userId);
    }

    return { id, status: body.status };
  }
}
