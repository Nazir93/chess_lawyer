import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { InvitesModule } from "../invites/index.js";
import { SettingsModule } from "../settings/index.js";
import { InviteRedeemedConsumer } from "./application/invite-redeemed.consumer.js";
import { LeadPurgeService } from "./application/lead-purge.service.js";
import { LeadsService } from "./application/leads.service.js";
import { AdminLeadsController } from "./http/admin-leads.controller.js";
import { PublicLeadsController } from "./http/public-leads.controller.js";
import { CaptchaClient } from "./infra/captcha.client.js";
import { LeadRateStore } from "./infra/lead-rate.store.js";
import { LeadStore } from "./infra/lead.store.js";

@Module({
  imports: [AccessModule, AuditModule, InvitesModule, SettingsModule],
  controllers: [PublicLeadsController, AdminLeadsController],
  providers: [
    LeadStore,
    LeadRateStore,
    CaptchaClient,
    LeadsService,
    LeadPurgeService,
    InviteRedeemedConsumer,
  ],
  exports: [LeadsService],
})
export class LeadsModule {}
