import {
  Controller,
  ForbiddenException,
  Get,
  OnModuleInit,
  Param,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import type { AppEnv } from "../../../env.js";
import type { AuthUser } from "../domain/auth-user.js";
import { MatrixPolicy } from "../application/matrix.policy.js";
import type { PolicyId } from "../domain/policies.js";

const POLICY_IDS = new Set<string>([
  "public.welcome",
  "invites.activate",
  "applications.writeOwn",
  "events.readCalendar",
  "events.register",
  "membership.readOwnCard",
  "checkin.verify",
  "profiles.readCatalog",
  "profiles.readPublic",
  "tournaments.submitResults",
  "tournaments.publish",
  "applications.review",
  "invites.issue",
  "membership.suspend",
  "admin.assignRoles",
  "settings.write",
  "admin.export",
  "audit.read",
  "erasure.fulfill",
]);

@Controller("v1/dev")
export class PolicyProbeController implements OnModuleInit {
  private enabled = false;

  constructor(
    private readonly config: ConfigService<AppEnv, true>,
    private readonly matrix: MatrixPolicy,
  ) {}

  onModuleInit() {
    const appEnv = this.config.get("APP_ENV", { infer: true });
    const issuer = this.config.get("DEV_SESSION_ISSUER", { infer: true });
    if (appEnv === "production" && issuer) {
      throw new ServiceUnavailableException(
        "DEV_SESSION_ISSUER must not be enabled in production",
      );
    }
    this.enabled = appEnv !== "production" && issuer;
  }

  @Get("policy-probe/:policyId")
  @Can(MatrixPolicy, "welcome")
  probe(
    @CurrentUser() user: AuthUser,
    @Param("policyId") policyId: string,
    @Query("eventId") eventId?: string,
    @Query("ownerUserId") ownerUserId?: string,
  ) {
    if (!this.enabled) {
      throw new ForbiddenException("Dev policy probe disabled");
    }
    if (!POLICY_IDS.has(policyId)) {
      throw new ForbiddenException("Unknown policy");
    }
    const allow = this.matrix.allow(user, policyId as PolicyId, {
      eventId,
      ownerUserId,
    });
    return { allow };
  }
}
