import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { CheckinBodySchema, OnsiteRegisterBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { EventsService } from "../application/events.service.js";

@Controller("v1/events")
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @Can(MatrixPolicy, "eventsReadCalendar")
  async list(
    @CurrentUser() user: AuthUser,
    @Query("tab") tab?: string,
    @Query("type") type?: string,
  ) {
    const resolved = tab === "past" ? "past" : "upcoming";
    if (tab && tab !== "upcoming" && tab !== "past") {
      throw new BadRequestException({
        code: "event_invalid_tab",
        message: "tab must be upcoming or past",
      });
    }
    return this.events.listMember({
      tab: resolved,
      typeFilter: type,
      userId: user.id,
    });
  }

  @Get(":id/calendar.ics")
  @Can(MatrixPolicy, "eventsReadCalendar")
  @Header("Content-Type", "text/calendar; charset=utf-8")
  async ics(@Param("id", ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { body, filename } = await this.events.getIcs(id);
    return new StreamableFile(Buffer.from(body, "utf8"), {
      type: "text/calendar; charset=utf-8",
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Post(":id/register")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsRegister")
  async register(
    @Param("id", ParseUUIDPipe) id: string,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException({
        code: "idempotency_key_required",
        message: "Idempotency-Key header is required",
      });
    }
    return this.events.register(id, user.id, idempotencyKey);
  }

  @Post(":id/unregister")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsRegister")
  async unregister(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.unregister(id, user.id);
  }

  @Post(":id/offers/:offerId/accept")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsRegister")
  async acceptOffer(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("offerId", ParseUUIDPipe) offerId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.acceptOffer(id, offerId, user.id);
  }

  @Post(":id/offers/:offerId/decline")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsRegister")
  async declineOffer(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("offerId", ParseUUIDPipe) offerId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.declineOffer(id, offerId, user.id);
  }

  @Get(":id/participants")
  @Can(MatrixPolicy, "eventsReadCalendar")
  async participants(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.listParticipants(id, user);
  }

  @Post(":id/checkin")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsReadCalendar")
  async checkin(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = CheckinBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "checkin_invalid_body",
        message: "membershipNumber or registrationId required",
      });
    }
    return this.events.checkIn(id, user, parsed.data);
  }

  @Post(":id/onsite-register")
  @HttpCode(200)
  @Can(MatrixPolicy, "eventsReadCalendar")
  async onsiteRegister(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = OnsiteRegisterBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "onsite_invalid_body",
        message: "membershipNumber required",
      });
    }
    return this.events.onsiteRegister(id, user, parsed.data.membershipNumber);
  }

  @Get(":id")
  @Can(MatrixPolicy, "eventsReadCalendar")
  async get(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.events.getMember(id, user);
  }
}
