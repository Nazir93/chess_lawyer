import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/index.js";
import { SettingsService } from "./application/settings.service.js";

@Module({
  imports: [AuditModule],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
