import { Controller, Get, Header, Param } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { MatrixPolicy } from "../../access/index.js";
import { TournamentsService } from "../application/tournaments.service.js";

@Controller("v1/events")
export class StandingsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Get(":id/standings")
  @Can(MatrixPolicy, "eventsReadCalendar")
  @Header("Cache-Control", "no-store")
  get(@Param("id") eventId: string) {
    return this.tournaments.getStandings(eventId);
  }
}
