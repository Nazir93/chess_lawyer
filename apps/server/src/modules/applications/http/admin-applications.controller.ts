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
import {
  ApplicationDecisionBodySchema,
  ApplicationNeedsInfoBodySchema,
} from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import type { ApplicationStatus } from "../domain/application-status.js";
import { ApplicationsService } from "../application/applications.service.js";

const STATUSES: ApplicationStatus[] = [
  "draft",
  "submitted",
  "needs_info",
  "approved",
  "rejected",
  "withdrawn",
];

@Controller("v1/admin/applications")
export class AdminApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "applicationsReview")
  async list(@Query("status") status?: string, @Query("cursor") cursor?: string) {
    const statusOk = STATUSES.includes(status as ApplicationStatus)
      ? (status as ApplicationStatus)
      : undefined;
    return this.applications.listAdmin({ status: statusOk, cursor });
  }

  @Get(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "applicationsReview")
  async get(@Param("id") id: string) {
    return this.applications.getAdmin(id);
  }

  @Post(":id/needs-info")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "applicationsReview")
  async needsInfo(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = ApplicationNeedsInfoBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "validation_error",
        message: "Message is required",
      });
    }
    return this.applications.needsInfo({
      id,
      actorId: user.id,
      message: parsed.data.message,
    });
  }

  @Post(":id/approve")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "applicationsReview")
  async approve(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = ApplicationDecisionBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "validation_error",
        message: "Reason is required",
      });
    }
    return this.applications.decide({
      id,
      actorId: user.id,
      action: "approve",
      reason: parsed.data.reason,
    });
  }

  @Post(":id/reject")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "applicationsReview")
  async reject(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = ApplicationDecisionBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "validation_error",
        message: "Reason is required",
      });
    }
    return this.applications.decide({
      id,
      actorId: user.id,
      action: "reject",
      reason: parsed.data.reason,
    });
  }
}
