import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { FilesModule } from "../files/index.js";
import { VenuesService } from "./application/venues.service.js";
import { AdminVenuesController } from "./http/admin-venues.controller.js";
import { VenuesController } from "./http/venues.controller.js";
import { VenueStore } from "./infra/venue.store.js";

@Module({
  imports: [AccessModule, AuditModule, FilesModule],
  controllers: [AdminVenuesController, VenuesController],
  providers: [VenueStore, VenuesService],
  exports: [VenuesService],
})
export class VenuesModule {}
