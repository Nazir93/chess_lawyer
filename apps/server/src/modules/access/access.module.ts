import { Module } from "@nestjs/common";
import { AdminClientPolicy } from "./application/admin-client.policy.js";
import { AdminDashboardPolicy } from "./application/admin-dashboard.policy.js";
import { MatrixPolicy } from "./application/matrix.policy.js";
import { RoleGrantService } from "./application/role-grant.service.js";
import { MeController } from "./http/me.controller.js";
import { PolicyProbeController } from "./http/policy-probe.controller.js";
import { FailCounterStore } from "./infra/fail-counter.store.js";
import { PrincipalLoader } from "./infra/principal.loader.js";

@Module({
  controllers: [MeController, PolicyProbeController],
  providers: [
    PrincipalLoader,
    MatrixPolicy,
    AdminClientPolicy,
    AdminDashboardPolicy,
    FailCounterStore,
    RoleGrantService,
  ],
  exports: [
    PrincipalLoader,
    MatrixPolicy,
    AdminClientPolicy,
    AdminDashboardPolicy,
    FailCounterStore,
    RoleGrantService,
  ],
})
export class AccessModule {}
