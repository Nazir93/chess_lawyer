import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { MatrixPolicy } from "../../access/index.js";
import { ContentService } from "../application/content.service.js";

@Controller("v1/announcements")
export class AnnouncementsController {
  constructor(private readonly content: ContentService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @Can(MatrixPolicy, "membershipReadHome")
  async list(@Query("cursor") cursor?: string, @Query("limit") limitRaw?: string) {
    const limit = clampLimit(limitRaw);
    return this.content.listMember({ limit, cursor: cursor ?? null });
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  @Can(MatrixPolicy, "membershipReadHome")
  async get(@Param("id") id: string) {
    return this.content.getMember(id);
  }
}

function clampLimit(raw?: string): number {
  const n = raw ? Number(raw) : 20;
  if (!Number.isFinite(n)) return 20;
  return Math.min(50, Math.max(1, Math.floor(n)));
}
