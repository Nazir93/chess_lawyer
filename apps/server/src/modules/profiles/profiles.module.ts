import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { FilesModule } from "../files/index.js";
import { SettingsModule } from "../settings/index.js";
import { CatalogService } from "./application/catalog.service.js";
import { ConsentsService } from "./application/consents.service.js";
import { ErasureFulfillService } from "./application/erasure-fulfill.service.js";
import { ProfileSeedService } from "./application/profile-seed.service.js";
import { ProfileService } from "./application/profile.service.js";
import { CatalogController } from "./http/catalog.controller.js";
import { ConsentsController } from "./http/consents.controller.js";
import { ErasureController } from "./http/erasure.controller.js";
import { NotificationPrefsController } from "./http/notification-prefs.controller.js";
import { ProfileController } from "./http/profile.controller.js";

@Module({
  imports: [AccessModule, AuditModule, FilesModule, SettingsModule],
  controllers: [
    ConsentsController,
    ErasureController,
    NotificationPrefsController,
    ProfileController,
    CatalogController,
  ],
  providers: [
    ConsentsService,
    ProfileSeedService,
    ProfileService,
    CatalogService,
    ErasureFulfillService,
  ],
  exports: [
    ConsentsService,
    ProfileSeedService,
    ProfileService,
    CatalogService,
    ErasureFulfillService,
  ],
})
export class ProfilesModule {}
