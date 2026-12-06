import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PatchMessageTemplateBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { MessageTemplatesService } from "../application/message-templates.service.js";

@Controller("v1/admin/message-templates")
export class AdminMessageTemplatesController {
  constructor(private readonly templates: MessageTemplatesService) {}

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  async list() {
    return this.templates.list();
  }

  @Patch(":key")
  @Can(AdminClientPolicy, "adminSurface")
  async patch(
    @Param("key") key: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchMessageTemplateBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "template_invalid_body",
        message: "Invalid template body",
      });
    }
    return this.templates.patch(key, parsed.data.body, user.id);
  }
}
