import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { TournamentsModule } from "../tournaments/index.js";
import { RatingOutboxConsumer } from "./application/rating-outbox.consumer.js";
import { RatingPollerService } from "./application/rating-poller.service.js";
import { RatingService } from "./application/rating.service.js";
import { AdminRatingController } from "./http/admin-rating.controller.js";
import { RatingsController } from "./http/ratings.controller.js";
import { RatingStore } from "./infra/rating.store.js";

@Module({
  imports: [
    AccessModule,
    AuditModule,
    TournamentsModule,
    MembershipModule,
    ProfilesModule,
  ],
  controllers: [AdminRatingController, RatingsController],
  providers: [RatingStore, RatingService, RatingOutboxConsumer, RatingPollerService],
  exports: [RatingService],
})
export class RatingModule {}
