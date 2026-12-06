import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditWriter } from "./application/audit-writer.service.js";
import { AuditController } from "./http/audit.controller.js";

@Module({
  imports: [AccessModule],
  controllers: [AuditController],
  providers: [AuditWriter],
  exports: [AuditWriter],
})
export class AuditModule {}
