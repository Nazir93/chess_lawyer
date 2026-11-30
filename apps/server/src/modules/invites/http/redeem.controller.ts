import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { RedeemInviteBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { InvitesService } from "../application/invites.service.js";

type ReqWithIp = {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};

function clientIp(req: ReqWithIp): string {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.ip ?? req.socket?.remoteAddress ?? "unknown";
}

@Controller("v1/invites")
export class RedeemController {
  constructor(private readonly invites: InvitesService) {}

  @Post("redeem")
  @HttpCode(200)
  @Can(MatrixPolicy, "invitesActivate")
  async redeem(
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
    @Req() req: ReqWithIp,
  ) {
    const parsed = RedeemInviteBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "invite_invalid",
        message: "Invite code is required",
      });
    }
    return this.invites.redeem({
      code: parsed.data.code,
      userId: user.id,
      ip: clientIp(req),
    });
  }
}
