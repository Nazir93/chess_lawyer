import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PushSubscribeBodySchema, PushUnsubscribeBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { PushService } from "../application/push.service.js";

@Controller("v1/push")
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get("vapid-public-key")
  @Can(MatrixPolicy, "notificationsReadOwn")
  @Header("Cache-Control", "no-store")
  vapidPublicKey() {
    return { publicKey: this.push.publicKeyOrThrow() };
  }

  @Post("subscribe")
  @HttpCode(200)
  @Can(MatrixPolicy, "notificationsReadOwn")
  @Header("Cache-Control", "no-store")
  async subscribe(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const parsed = PushSubscribeBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "push_invalid_body",
        message: "Invalid subscribe payload",
      });
    }
    return this.push.subscribe({
      userId: user.id,
      endpoint: parsed.data.endpoint,
      keys: parsed.data.keys,
    });
  }

  @Delete("subscribe")
  @HttpCode(200)
  @Can(MatrixPolicy, "notificationsReadOwn")
  @Header("Cache-Control", "no-store")
  async unsubscribe(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const parsed = PushUnsubscribeBodySchema.safeParse(raw ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "push_invalid_body",
        message: "Invalid unsubscribe payload",
      });
    }
    return this.push.unsubscribe({
      userId: user.id,
      endpoint: parsed.data.endpoint,
    });
  }
}
