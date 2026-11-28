import { Controller, Get } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import type { AuthUser } from "../domain/auth-user.js";
import { MatrixPolicy } from "../application/matrix.policy.js";

@Controller("v1")
export class MeController {
  @Get("me")
  @Can(MatrixPolicy, "welcome")
  me(@CurrentUser() user: AuthUser) {
    const p = user.principal;
    return {
      userId: p.userId,
      base: p.base,
      membershipStatus: p.membershipStatus,
      membershipNumber: p.membershipNumber,
      displayName: p.displayName,
      honorary: p.honorary,
      roles: p.roles.map((r) => ({
        role: r.role,
        scopeType: r.scopeType,
        scopeId: r.scopeId,
      })),
      capabilities: p.roles.map((r) => r.role),
    };
  }
}
