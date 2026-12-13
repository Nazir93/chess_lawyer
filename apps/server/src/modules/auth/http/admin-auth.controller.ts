import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser, Public } from "@nestjs/authentication";
import { z } from "zod";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { AdminAuthService } from "../application/admin-auth.service.js";

const loginBodySchema = z.object({
  id: z.union([z.number(), z.string()]),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  auth_date: z.union([z.number(), z.string()]),
  hash: z.string().min(1),
});

const passwordLoginBodySchema = z.object({
  login: z.string().min(1).max(120),
  password: z.string().min(1).max(200),
});

const enrollmentBodySchema = z.object({
  enrollmentToken: z.string().min(1),
});

const confirmBodySchema = z.object({
  enrollmentToken: z.string().min(1),
  code: z.string().min(1).max(64),
});

const verifyBodySchema = z.object({
  mfaToken: z.string().min(1),
  code: z.string().min(1).max(64),
});

type ReqWithIp = {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};

type ResWithHeader = {
  setHeader?: (name: string, value: string) => void;
  appendHeader?: (name: string, value: string) => void;
};

function clientIp(req: ReqWithIp): string {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.ip ?? req.socket?.remoteAddress ?? "unknown";
}

function cookieHeader(req: ReqWithIp): string | undefined {
  const raw = req.headers?.cookie ?? req.headers?.Cookie;
  if (Array.isArray(raw)) return raw[0];
  return typeof raw === "string" ? raw : undefined;
}

function appendSetCookie(res: ResWithHeader, cookie: string): void {
  if (typeof res.appendHeader === "function") {
    res.appendHeader("Set-Cookie", cookie);
    return;
  }
  res.setHeader?.("Set-Cookie", cookie);
}

@Controller("v1/auth/admin")
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Public()
  @Post("password/login")
  @HttpCode(200)
  async loginPassword(@Body() raw: unknown, @Req() req: ReqWithIp) {
    const parsed = passwordLoginBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "login_invalid",
        message: "Invalid login or password",
      });
    }
    return this.auth.loginPassword(
      parsed.data.login,
      parsed.data.password,
      clientIp(req),
    );
  }

  @Public()
  @Post("telegram/login")
  @HttpCode(200)
  async login(@Body() raw: unknown, @Req() req: ReqWithIp) {
    const parsed = loginBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "login_invalid",
        message: "Invalid Telegram login data",
      });
    }
    return this.auth.loginTelegram(parsed.data, clientIp(req));
  }

  @Public()
  @Post("mfa/setup/start")
  @HttpCode(200)
  async setupStart(@Body() raw: unknown) {
    const parsed = enrollmentBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "enrollment_invalid",
        message: "Enrollment token is required",
      });
    }
    return this.auth.setupStart(parsed.data.enrollmentToken);
  }

  @Public()
  @Post("mfa/setup/confirm")
  @HttpCode(200)
  async setupConfirm(@Body() raw: unknown, @Req() req: ReqWithIp) {
    const parsed = confirmBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "enrollment_invalid",
        message: "Enrollment token and code are required",
      });
    }
    return this.auth.setupConfirm(
      parsed.data.enrollmentToken,
      parsed.data.code,
      clientIp(req),
    );
  }

  @Public()
  @Post("mfa/verify")
  @HttpCode(200)
  async verify(
    @Body() raw: unknown,
    @Req() req: ReqWithIp,
    @Res({ passthrough: true }) res: ResWithHeader,
  ) {
    const parsed = verifyBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnauthorizedException({
        code: "mfa_token_invalid",
        message: "MFA token and code are required",
      });
    }
    const result = await this.auth.verifyMfa(
      parsed.data.mfaToken,
      parsed.data.code,
      clientIp(req),
    );
    appendSetCookie(res, result.setCookie);
    const { setCookie: _, ...body } = result;
    return body;
  }

  @Post("logout")
  @HttpCode(204)
  @Can(AdminClientPolicy, "adminSession")
  async logout(
    @CurrentUser() user: AuthUser,
    @Req() req: ReqWithIp,
    @Res({ passthrough: true }) res: ResWithHeader,
  ) {
    const result = await this.auth.logout(user.id, cookieHeader(req));
    appendSetCookie(res, result.setCookie);
  }
}
