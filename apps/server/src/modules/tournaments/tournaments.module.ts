import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { TournamentsService } from "./application/tournaments.service.js";
import { AdminTournamentsController } from "./http/admin-tournaments.controller.js";
import { StandingsController } from "./http/standings.controller.js";
import { TournamentStore } from "./infra/tournament.store.js";

@Module({
  imports: [AccessModule, AuditModule, MembershipModule, ProfilesModule],
  controllers: [AdminTournamentsController, StandingsController],
  providers: [TournamentStore, TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
