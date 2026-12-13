import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { BroadcastBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { BroadcastService } from "../application/broadcast.service.js";

@Controller("v1/admin/broadcasts")
export class AdminBroadcastsController {
  constructor(private readonly broadcasts: BroadcastService) {}

  @Get("preview")
  @Can(AdminClientPolicy, "adminSurface")
  async preview() {
    return this.broadcasts.preview();
  }

  @Post("test")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  async sendTest(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = BroadcastBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "broadcast_invalid_body",
        message: "Invalid broadcast payload",
      });
    }
    return this.broadcasts.sendTest(parsed.data, user.id);
  }

  @Post()
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  async send(
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    const parsed = BroadcastBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "broadcast_invalid_body",
        message: "Invalid broadcast payload",
      });
    }
    return this.broadcasts.send(parsed.data, user.id, idempotencyKey ?? "");
  }
}
