import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from "@nestjs/common";
import { Public } from "@nestjs/authentication";
import { PublicLeadBodySchema } from "@lcc/contracts";
import { LeadsService } from "../application/leads.service.js";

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
  return req.ip ?? req.socket?.remoteAddress ?? "0.0.0.0";
}

@Controller("v1/public/leads")
export class PublicLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  @Public()
  @HttpCode(202)
  async submit(
    @Body() raw: unknown,
    @Req() req: ReqWithIp,
    @Headers("origin") origin: string | undefined,
    @Headers("x-lcc-captcha-bypass") bypassHeader: string | undefined,
  ) {
    const parsed = PublicLeadBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "lead_invalid_body",
        message: "Invalid lead payload",
      });
    }
    return this.leads.submitPublic({
      body: parsed.data,
      ip: clientIp(req),
      origin,
      bypassHeader,
    });
  }
}
