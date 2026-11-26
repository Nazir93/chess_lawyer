import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { ConsentsService } from "./application/consents.service.js";
import { ConsentsController } from "./http/consents.controller.js";
import { ErasureController } from "./http/erasure.controller.js";

@Module({
  imports: [AccessModule, AuditModule],
  controllers: [ConsentsController, ErasureController],
  providers: [ConsentsService],
  exports: [ConsentsService],
})
export class ProfilesModule {}
