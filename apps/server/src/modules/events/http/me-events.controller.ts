import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { EventsService } from "../application/events.service.js";

@Controller("v1/me/events")
export class MeEventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @Can(MatrixPolicy, "eventsReadCalendar")
  async list(@Query("tab") tab: string | undefined, @CurrentUser() user: AuthUser) {
    const resolved =
      tab === "waitlist" ? "waitlist" : tab === "past" ? "past" : "upcoming";
    if (tab && tab !== "upcoming" && tab !== "waitlist" && tab !== "past") {
      throw new BadRequestException({
        code: "event_invalid_tab",
        message: "tab must be upcoming, waitlist, or past",
      });
    }
    return this.events.listMine(user.id, resolved);
  }
}
