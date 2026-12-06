import { BadRequestException, Body, Controller, Get, Patch } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { NotificationPrefsSchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ProfileSeedService } from "../application/profile-seed.service.js";

@Controller("v1/me/notification-prefs")
export class NotificationPrefsController {
  constructor(private readonly profiles: ProfileSeedService) {}

  @Get()
  @Can(MatrixPolicy, "membershipReadHome")
  async get(@CurrentUser() user: AuthUser) {
    return this.profiles.getNotificationPrefs(user.id);
  }

  @Patch()
  @Can(MatrixPolicy, "membershipReadHome")
  async patch(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = NotificationPrefsSchema.partial().safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "prefs_invalid_body",
        message: "Invalid notification prefs",
      });
    }
    return this.profiles.patchNotificationPrefs(user.id, parsed.data);
  }
}
