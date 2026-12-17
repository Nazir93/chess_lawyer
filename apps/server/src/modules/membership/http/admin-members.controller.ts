import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import {
  MembershipStatusActionBodySchema,
  PatchMemberNoteBodySchema,
} from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { MembershipService } from "../application/membership.service.js";

const STATUSES = new Set(["active", "suspended", "terminated"]);

@Controller("v1/admin/members")
export class AdminMembersController {
  constructor(
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
  ) {}

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membersRead")
  async list(
    @Query("status") statusRaw?: string,
    @Query("limit") limitRaw?: string,
    @Query("cursor") cursor?: string,
  ) {
    let status: "active" | "suspended" | "terminated" | undefined;
    if (statusRaw) {
      if (!STATUSES.has(statusRaw)) {
        throw new BadRequestException({
          code: "validation_error",
          message: "Invalid status filter",
        });
      }
      status = statusRaw as "active" | "suspended" | "terminated";
    }
    if (cursor) {
      const [datePart, idPart] = cursor.split("|");
      if (
        !datePart ||
        !idPart ||
        !/^\d{4}-\d{2}-\d{2}$/.test(datePart) ||
        !/^[0-9a-f-]{36}$/i.test(idPart)
      ) {
        throw new BadRequestException({
          code: "validation_error",
          message: "Invalid cursor",
        });
      }
    }
    const limit = Math.min(Math.max(Number(limitRaw) || 20, 1), 50);
    const page = await this.membership.listAdmin({
      status,
      limit,
      cursor: cursor ?? null,
    });
    const names = await this.profiles.getDisplayNames(page.items.map((m) => m.userId));
    return {
      items: page.items.map((m) => ({
        id: m.id,
        userId: m.userId,
        number: m.number,
        status: m.status,
        type: m.type,
        honorary: m.honorary,
        startDate: m.startDate,
        endDate: m.endDate,
        displayName: names.get(m.userId) ?? null,
      })),
      nextCursor: page.nextCursor,
    };
  }

  @Get(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membersRead")
  async detail(@Param("id", ParseUUIDPipe) id: string) {
    const m = await this.membership.getAdmin(id);
    const displayName = await this.profiles.getDisplayName(m.userId);
    return this.toDetail(m, displayName);
  }

  @Patch(":id/note")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membersRead")
  async patchNote(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchMemberNoteBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "membership_note_invalid",
        message: "adminNote required (nullable string, max 2000)",
      });
    }
    const m = await this.membership.updateAdminNote({
      membershipId: id,
      adminNote: parsed.data.adminNote,
      actorId: user.id,
    });
    const displayName = await this.profiles.getDisplayName(m.userId);
    return this.toDetail(m, displayName);
  }

  @Post(":id/suspend")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membershipSuspend")
  async suspend(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mutate(id, "suspend", raw, user);
  }

  @Post(":id/terminate")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membershipSuspend")
  async terminate(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mutate(id, "terminate", raw, user);
  }

  @Post(":id/restore")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "membershipSuspend")
  async restore(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    return this.mutate(id, "restore", raw, user);
  }

  private async mutate(
    id: string,
    action: "suspend" | "terminate" | "restore",
    raw: unknown,
    user: AuthUser,
  ) {
    const parsed = MembershipStatusActionBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "membership_reason_required",
        message: "Reason required (min 3 characters)",
      });
    }
    const m = await this.membership.changeStatus({
      membershipId: id,
      action,
      reason: parsed.data.reason,
      actorId: user.id,
    });
    const displayName = await this.profiles.getDisplayName(m.userId);
    return this.toDetail(m, displayName);
  }

  private toDetail(
    m: {
      id: string;
      userId: string;
      number: string;
      status: string;
      type: string;
      honorary: boolean;
      startDate: string;
      endDate: string | null;
      adminNote: string | null;
    },
    displayName: string | null,
  ) {
    return {
      id: m.id,
      userId: m.userId,
      number: m.number,
      status: m.status,
      type: m.type,
      honorary: m.honorary,
      startDate: m.startDate,
      endDate: m.endDate,
      adminNote: m.adminNote,
      displayName,
    };
  }
}
