import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { InvitesModule } from "../invites/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { ApplicationsService } from "./application/applications.service.js";
import { AdminApplicationsController } from "./http/admin-applications.controller.js";
import { ApplicationsController } from "./http/applications.controller.js";
import { ApplicationStore } from "./infra/application.store.js";

@Module({
  imports: [AccessModule, AuditModule, InvitesModule, MembershipModule, ProfilesModule],
  controllers: [ApplicationsController, AdminApplicationsController],
  providers: [ApplicationStore, ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
