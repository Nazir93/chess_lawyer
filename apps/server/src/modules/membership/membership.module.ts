import { Module } from "@nestjs/common";
import { AccessModule } from "../access/index.js";
import { AuditModule } from "../audit/index.js";
import { ProfilesModule } from "../profiles/index.js";
import { SettingsModule } from "../settings/index.js";
import { CardService } from "./application/card.service.js";
import { MembershipService } from "./application/membership.service.js";
import { AdminMembersController } from "./http/admin-members.controller.js";
import { CardController } from "./http/card.controller.js";
import { CardTokenUsedStore } from "./infra/card-token-used.store.js";
import { MembershipStore } from "./infra/membership.store.js";

@Module({
  imports: [AccessModule, AuditModule, ProfilesModule, SettingsModule],
  controllers: [AdminMembersController, CardController],
  providers: [MembershipStore, MembershipService, CardTokenUsedStore, CardService],
  exports: [MembershipService, CardService],
})
export class MembershipModule {}
