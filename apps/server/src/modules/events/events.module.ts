import { Module, forwardRef } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { RatingModule } from "../rating/index.js";
import { SettingsModule } from "../settings/index.js";
import { TournamentsModule } from "../tournaments/index.js";
import { FilesModule } from "../files/index.js";
import { VenuesModule } from "../venues/index.js";
import { EventsService } from "./application/events.service.js";
import { SeatOfferExpiryService } from "./application/seat-offer-expiry.service.js";
import { AdminEventsController } from "./http/admin-events.controller.js";
import { CheckinVerifyController } from "./http/checkin-verify.controller.js";
import { EventsController } from "./http/events.controller.js";
import { MeEventsController } from "./http/me-events.controller.js";
import { EventStore } from "./infra/event.store.js";

@Module({
  imports: [
    AccessModule,
    AuditModule,
    SettingsModule,
    VenuesModule,
    FilesModule,
    MembershipModule,
    ProfilesModule,
    TournamentsModule,
    forwardRef(() => RatingModule),
  ],
  controllers: [
    AdminEventsController,
    EventsController,
    MeEventsController,
    CheckinVerifyController,
  ],
  providers: [EventStore, EventsService, SeatOfferExpiryService],
  exports: [EventsService],
})
export class EventsModule {}
