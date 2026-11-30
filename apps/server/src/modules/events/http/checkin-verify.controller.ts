import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { CheckinVerifyBodySchema } from "@lcc/contracts";
import type { AuthUser } from "../../access/index.js";
import { EventsService } from "../application/events.service.js";

@Controller("v1/checkin")
export class CheckinVerifyController {
  constructor(private readonly events: EventsService) {}

  @Post("verify")
  @HttpCode(200)
  async verify(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = CheckinVerifyBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "checkin_verify_invalid_body",
        message: "eventId and token required",
      });
    }
    return this.events.verifyQrCheckin(user, parsed.data);
  }
}
