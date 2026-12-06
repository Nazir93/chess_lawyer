import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PatchLeadBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { LeadsService } from "../application/leads.service.js";
import type { LeadStatus } from "../domain/lead-status.js";

@Controller("v1/admin/leads")
export class AdminLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "leadsManage")
  async list(@Query("status") status?: string, @Query("cursor") cursor?: string) {
    const statusOk = isLeadStatus(status) ? status : undefined;
    return this.leads.listAdmin({ status: statusOk, cursor });
  }

  @Get(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "leadsManage")
  async get(@Param("id") id: string) {
    return this.leads.getAdmin(id);
  }

  @Patch(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "leadsManage")
  async patch(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchLeadBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "lead_invalid_body",
        message: "Invalid lead patch",
      });
    }
    return this.leads.patchAdmin(id, parsed.data, user.id);
  }

  @Post(":id/invite")
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "leadsManage")
  @Can(MatrixPolicy, "invitesIssue")
  async invite(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.leads.issueInvite(id, user.id);
  }
}

function isLeadStatus(v: string | undefined): v is LeadStatus {
  return (
    v === "new" ||
    v === "contacted" ||
    v === "invited" ||
    v === "declined" ||
    v === "spam"
  );
}
