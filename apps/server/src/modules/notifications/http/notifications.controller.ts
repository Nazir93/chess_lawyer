import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { MarkNotificationsReadBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { InboxService } from "../application/inbox.service.js";

@Controller("v1/notifications")
export class NotificationsController {
  constructor(private readonly inbox: InboxService) {}

  @Get()
  @Can(MatrixPolicy, "notificationsReadOwn")
  @Header("Cache-Control", "no-store")
  async list(
    @CurrentUser() user: AuthUser,
    @Query("limit") limitRaw?: string,
    @Query("cursor") cursor?: string,
  ) {
    let limit: number | undefined;
    if (limitRaw !== undefined) {
      const n = Number(limitRaw);
      if (!Number.isFinite(n)) {
        throw new BadRequestException({
          code: "notifications_invalid_limit",
          message: "limit must be a number",
        });
      }
      limit = n;
    }
    return this.inbox.list(user.id, { limit, cursor });
  }

  @Post("read")
  @HttpCode(200)
  @Can(MatrixPolicy, "notificationsReadOwn")
  @Header("Cache-Control", "no-store")
  async markRead(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const parsed = MarkNotificationsReadBodySchema.safeParse(raw ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "notifications_invalid_body",
        message: "Invalid read payload",
      });
    }
    return this.inbox.markRead(user.id, parsed.data.ids);
  }
}
