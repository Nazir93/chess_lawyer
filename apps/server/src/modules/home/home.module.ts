import { Global, Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { ContentModule } from "../content/index.js";
import { EventsModule } from "../events/index.js";
import { MembershipModule } from "../membership/index.js";
import {
  MEMBER_RATING_PORT,
  MEMBERSHIP_ERASURE_PORT,
  ProfilesModule,
} from "../profiles/index.js";
import { RatingModule, RatingReadService } from "../rating/index.js";
import { STANDINGS_RATING_PORT, TournamentsModule } from "../tournaments/index.js";
import { MembershipService } from "../membership/index.js";
import { MemberPublicReadService } from "./application/member-public-read.service.js";
import { HomeController } from "./http/home.controller.js";

/** Facade for GET /v1/home + member rating/erasure ports (breaks cycles). */
@Global()
@Module({
  imports: [
    AccessModule,
    MembershipModule,
    ProfilesModule,
    EventsModule,
    RatingModule,
    TournamentsModule,
    ContentModule,
  ],
  controllers: [HomeController],
  providers: [
    MemberPublicReadService,
    { provide: MEMBER_RATING_PORT, useExisting: MemberPublicReadService },
    { provide: MEMBERSHIP_ERASURE_PORT, useExisting: MembershipService },
    { provide: STANDINGS_RATING_PORT, useExisting: RatingReadService },
  ],
  exports: [
    MemberPublicReadService,
    MEMBER_RATING_PORT,
    MEMBERSHIP_ERASURE_PORT,
    STANDINGS_RATING_PORT,
  ],
})
export class HomeModule {}
