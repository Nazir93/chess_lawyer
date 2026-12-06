import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnv } from "../../../env.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { SettingsService } from "../../settings/index.js";
import { issueCardToken, verifyCardToken } from "../domain/card-token.js";
import { CardTokenUsedStore } from "../infra/card-token-used.store.js";
import { MembershipStore } from "../infra/membership.store.js";

@Injectable()
export class CardService {
  constructor(
    private readonly store: MembershipStore,
    private readonly profiles: ProfileSeedService,
    private readonly settings: SettingsService,
    private readonly used: CardTokenUsedStore,
    private readonly config: ConfigService<AppEnv, true>,
  ) {}

  private secret(): string {
    const s = this.config.get("CARD_QR_SECRET", { infer: true });
    if (!s) {
      throw new UnauthorizedException({
        code: "card_secret_missing",
        message: "CARD_QR_SECRET is not configured",
      });
    }
    return s;
  }

  async getMine(userId: string) {
    const row = await this.store.findByUserId(userId);
    if (!row || row.status !== "active") {
      throw new ForbiddenException({
        code: "card_forbidden",
        message: "Card is available to active members only",
      });
    }
    const br07 = (await this.settings.getBusinessRule("BR07")) as {
      ttlSeconds: number;
    };
    const ttlSeconds = br07.ttlSeconds > 0 ? br07.ttlSeconds : 60;
    const issued = issueCardToken({
      membershipId: row.id,
      ttlSeconds,
      secret: this.secret(),
    });
    const displayName =
      (await this.profiles.getDisplayName(userId))?.trim() || row.number;
    return {
      displayName,
      membershipNumber: row.number,
      membershipStatus: row.status,
      honorary: row.honorary,
      qrToken: issued.token,
      expiresAt: issued.expiresAt.toISOString(),
      ttlSeconds,
    };
  }

  /**
   * Verify signature/expiry and consume jti once.
   * Returns membershipId or throws-shaped error codes via result.
   */
  async consumeToken(token: string): Promise<
    | { ok: true; membershipId: string }
    | {
        ok: false;
        code: "token_invalid" | "token_expired" | "token_reused";
      }
  > {
    const verified = verifyCardToken(token, this.secret());
    if (!verified.ok) return verified;
    const leftoverSec = verified.payload.exp - Math.floor(Date.now() / 1000);
    const first = await this.used.consumeOnce(verified.payload.jti, leftoverSec + 60);
    if (!first) {
      return { ok: false, code: "token_reused" };
    }
    return { ok: true, membershipId: verified.payload.mid };
  }

  async findMembershipForVerify(membershipId: string) {
    return this.store.findById(membershipId);
  }
}
