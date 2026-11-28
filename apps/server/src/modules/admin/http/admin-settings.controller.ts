import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PatchBusinessRuleBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { SettingsService } from "../../settings/index.js";

@Controller("v1/admin/settings/business-rules")
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "settingsWrite")
  async list() {
    return this.settings.listAll();
  }

  @Patch(":code")
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "settingsWrite")
  async patch(
    @CurrentUser() user: AuthUser,
    @Param("code") code: string,
    @Body() raw: unknown,
  ) {
    const parsed = PatchBusinessRuleBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnprocessableEntityException({
        code: "business_rule_invalid",
        message: "Invalid body",
      });
    }
    return this.settings.patch(code, parsed.data.value, user.id);
  }
}
