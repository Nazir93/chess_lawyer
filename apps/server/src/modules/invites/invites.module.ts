import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { SettingsModule } from "../settings/index.js";
import { InvitesService } from "./application/invites.service.js";
import { AdminInvitesController } from "./http/admin-invites.controller.js";
import { RedeemController } from "./http/redeem.controller.js";
import { InviteStore } from "./infra/invite.store.js";

@Module({
  imports: [AccessModule, SettingsModule, AuditModule],
  controllers: [AdminInvitesController, RedeemController],
  providers: [InviteStore, InvitesService],
  exports: [InvitesService],
})
export class InvitesModule {}
