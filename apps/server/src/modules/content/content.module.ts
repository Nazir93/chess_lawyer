import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { FilesModule } from "../files/index.js";
import { ContentService } from "./application/content.service.js";
import { AdminAnnouncementsController } from "./http/admin-announcements.controller.js";
import { AnnouncementsController } from "./http/announcements.controller.js";
import { AnnouncementStore } from "./infra/announcement.store.js";

@Module({
  imports: [AccessModule, AuditModule, FilesModule],
  controllers: [AdminAnnouncementsController, AnnouncementsController],
  providers: [AnnouncementStore, ContentService],
  exports: [ContentService],
})
export class ContentModule {}
