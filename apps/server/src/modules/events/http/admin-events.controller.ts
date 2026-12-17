import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import {
  AssignEventOrganizerBodySchema,
  CancelEventBodySchema,
  CheckinBodySchema,
  PromoteRegistrationBodySchema,
  CreateEventBodySchema,
  EventStatusSchema,
  OnsiteRegisterBodySchema,
  PatchEventBodySchema,
} from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { EventsService } from "../application/events.service.js";
import type { EventStatus } from "../domain/status.js";

@Controller("v1/admin/events")
export class AdminEventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @Can(AdminClientPolicy, "adminSession")
  async list(@CurrentUser() user: AuthUser, @Query("status") status?: string) {
    let parsed: EventStatus | undefined;
    if (status) {
      const s = EventStatusSchema.safeParse(status);
      if (!s.success) {
        throw new BadRequestException({
          code: "event_invalid_status",
          message: "Invalid status filter",
        });
      }
      parsed = s.data;
    }
    return this.events.listAdminForViewer(user, parsed);
  }

  @Post()
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async create(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = CreateEventBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "event_invalid_body",
        message: "Invalid event payload",
      });
    }
    const { privacyPolicyAck: _ack, ...input } = parsed.data;
    return this.events.create(input, user.id);
  }

  @Get(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async get(@Param("id", ParseUUIDPipe) id: string) {
    return this.events.getAdmin(id);
  }

  @Patch(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async patch(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchEventBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "event_invalid_body",
        message: "Invalid event patch",
      });
    }
    return this.events.update(id, parsed.data, user.id);
  }

  @Post(":id/publish")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async publish(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.events.publish(id, user.id);
  }

  @Post(":id/cancel")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async cancel(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = CancelEventBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "event_cancel_reason_required",
        message: "Cancel reason is required",
      });
    }
    return this.events.cancel(id, parsed.data.reason, user.id);
  }

  @Post(":id/complete")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async complete(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.complete(id, user.id);
  }

  @Post(":id/announce")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async announce(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException({
        code: "idempotency_key_required",
        message: "Idempotency-Key header is required",
      });
    }
    return this.events.announce(id, user.id, idempotencyKey);
  }

  @Get(":id/participants")
  @Can(AdminClientPolicy, "adminSession")
  async participants(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.listParticipants(id, user);
  }

  @Post(":id/registrations/:registrationId/promote")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
  async promote(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("registrationId", ParseUUIDPipe) registrationId: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PromoteRegistrationBodySchema.safeParse(raw ?? {});
    if (!parsed.success) {
      throw new BadRequestException({
        code: "promote_invalid_body",
        message: "Invalid promote body",
      });
    }
    return this.events.promoteFromWaitlist(
      id,
      registrationId,
      user,
      parsed.data.reason,
    );
  }

  @Post(":id/checkin")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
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
  @Can(AdminClientPolicy, "adminSession")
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

  @Get(":id/organizers")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async listOrganizers(@Param("id", ParseUUIDPipe) id: string) {
    return this.events.listOrganizers(id);
  }

  @Post(":id/organizers")
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "eventsManage")
  async assignOrganizer(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = AssignEventOrganizerBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "organizer_invalid_body",
        message: "userId required",
      });
    }
    return this.events.assignOrganizer(id, parsed.data.userId, user.id);
  }
}
