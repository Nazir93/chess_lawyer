import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { IssueInviteBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { InvitesService } from "../application/invites.service.js";

@Controller("v1/admin/invites")
export class AdminInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "invitesIssue")
  async issue(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = IssueInviteBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "invite_invalid_body",
        message: "Invalid invite payload",
      });
    }
    return this.invites.issue({
      kind: parsed.data.kind,
      intendedFor: parsed.data.intendedFor,
      maxUses: parsed.data.maxUses,
      actorId: user.id,
    });
  }

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "invitesIssue")
  async list(
    @Query("status") status?: string,
    @Query("kind") kind?: string,
    @Query("cursor") cursor?: string,
  ) {
    const statusOk =
      status === "active" ||
      status === "exhausted" ||
      status === "expired" ||
      status === "revoked"
        ? status
        : undefined;
    const kindOk = kind === "named" || kind === "group" ? kind : undefined;
    return this.invites.list({
      status: statusOk,
      kind: kindOk,
      cursor,
    });
  }

  @Post(":id/revoke")
  @HttpCode(204)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "invitesIssue")
  async revoke(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    await this.invites.revoke(id, user.id);
  }

  @Get(":id/redemptions")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "invitesIssue")
  async redemptions(@Param("id") id: string) {
    return this.invites.listRedemptions(id);
  }
}
