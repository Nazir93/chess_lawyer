import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import { CheckinVerifyBodySchema } from "@lcc/contracts";
import type { AuthUser } from "../../access/index.js";
import { MatrixPolicy } from "../../access/index.js";
import { EventsService } from "../application/events.service.js";

@Controller("v1/checkin")
export class CheckinVerifyController {
  constructor(private readonly events: EventsService) {}

  /**
   * Mini App S17 door scan. Gate like member POST /events/:id/checkin;
   * EventsService.verifyQrCheckin still enforces checkin.verify for the event.
   * Do not use AdminClientPolicy.adminSession (that was a 403 for Mini App sessions).
   */
  @Post("verify")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsReadCalendar")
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
