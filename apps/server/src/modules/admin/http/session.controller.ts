import { Controller, Get } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { AdminAuthService } from "../../auth/index.js";

@Controller("v1/admin")
export class AdminSessionController {
  constructor(private readonly auth: AdminAuthService) {}

  @Get("session")
  @Can(AdminClientPolicy, "adminSurface")
  async session(@CurrentUser() user: AuthUser) {
    return this.auth.sessionProbe(user.id);
  }
}
