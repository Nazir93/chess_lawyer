export { AccessModule } from "./access.module.js";
export { PrincipalLoader } from "./infra/principal.loader.js";
export { FailCounterStore, type FailCounterScope } from "./infra/fail-counter.store.js";
export { MatrixPolicy } from "./application/matrix.policy.js";
export { AdminClientPolicy } from "./application/admin-client.policy.js";
export { AdminDashboardPolicy } from "./application/admin-dashboard.policy.js";
export { RoleGrantService } from "./application/role-grant.service.js";
export type { AuthUser, AuthClient } from "./domain/auth-user.js";
export {
  resolvePrincipal,
  type EffectivePrincipal,
  type PrincipalBase,
} from "./domain/principal.js";
export {
  evaluatePolicy,
  type PolicyId,
  type ResourceContext,
} from "./domain/policies.js";
