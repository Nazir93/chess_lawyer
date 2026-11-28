import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { ApplicationsModule } from "../applications/index.js";
import { AuditModule } from "../audit/index.js";
import { AuthModule } from "../auth/index.js";
import { EventsModule } from "../events/index.js";
import { LeadsModule } from "../leads/index.js";
import { MembershipModule } from "../membership/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { RatingModule } from "../rating/index.js";
import { SettingsModule } from "../settings/index.js";
import { TournamentsModule } from "../tournaments/index.js";
import { AdminDashboardService } from "./application/admin-dashboard.service.js";
import { AdminRolesService } from "./application/admin-roles.service.js";
import { MembersExportService } from "./application/members-export.service.js";
import { AdminDashboardController } from "./http/dashboard.controller.js";
import { AdminMembersExportController } from "./http/admin-members-export.controller.js";
import { AdminRolesController } from "./http/admin-roles.controller.js";
import { AdminSettingsController } from "./http/admin-settings.controller.js";
import { AdminSessionController } from "./http/session.controller.js";

@Module({
  imports: [
    AuthModule,
    AccessModule,
    SettingsModule,
    MembershipModule,
    ApplicationsModule,
    LeadsModule,
    EventsModule,
    TournamentsModule,
    ProfilesModule,
    RatingModule,
    AuditModule,
  ],
  controllers: [
    AdminSessionController,
    AdminDashboardController,
    AdminRolesController,
    AdminSettingsController,
    AdminMembersExportController,
  ],
  providers: [AdminDashboardService, AdminRolesService, MembersExportService],
})
export class AdminModule {}
