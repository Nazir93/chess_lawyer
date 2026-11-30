import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { AnnouncementBodySchema, PublishAnnouncementBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { ContentService } from "../application/content.service.js";

const PatchSchema = AnnouncementBodySchema.partial();

@Controller("v1/admin/announcements")
export class AdminAnnouncementsController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  async list(
    @Query("cursor") cursor?: string,
    @Query("status") status?: string,
    @Query("limit") limitRaw?: string,
  ) {
    const limit = clampLimit(limitRaw);
    let statusFilter: "draft" | "published" | "unpublished" | undefined;
    if (status === "draft" || status === "published" || status === "unpublished") {
      statusFilter = status;
    }
    return this.content.listAdmin({
      status: statusFilter,
      limit,
      cursor: cursor ?? null,
    });
  }

  @Post()
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  async create(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = AnnouncementBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "announcement_invalid_body",
        message: "Invalid announcement payload",
      });
    }
    return this.content.createDraft(parsed.data, user.id);
  }

  @Patch(":id")
  @Can(AdminClientPolicy, "adminSurface")
  async patch(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "announcement_invalid_body",
        message: "Invalid announcement patch",
      });
    }
    return this.content.patch(id, parsed.data, user.id);
  }

  @Post(":id/publish")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  async publish(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PublishAnnouncementBodySchema.safeParse(raw ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "announcement_invalid_body",
        message: "Invalid publish payload",
      });
    }
    return this.content.publish(id, user.id, parsed.data.notify);
  }

  @Post(":id/unpublish")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  async unpublish(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.content.unpublish(id, user.id);
  }
}

function clampLimit(raw?: string): number {
  const n = raw ? Number(raw) : 20;
  if (!Number.isFinite(n)) return 20;
  return Math.min(50, Math.max(1, Math.floor(n)));
}
