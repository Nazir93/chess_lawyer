import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Patch,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import {
  PatchMyProfileBodySchema,
  PatchMySettingsBodySchema,
  UploadFileBodySchema,
} from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ProfileService } from "../application/profile.service.js";

@Controller("v1/me")
export class ProfileController {
  constructor(
    private readonly profiles: ProfileService,
    private readonly matrix: MatrixPolicy,
  ) {}

  @Get("profile")
  @Can(MatrixPolicy, "membershipReadHome")
  async get(@CurrentUser() user: AuthUser) {
    this.assertMemberClient(user);
    return this.profiles.getMine(user.id);
  }

  @Patch("profile")
  @Can(MatrixPolicy, "membershipReadHome")
  async patchProfile(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    this.assertMemberClient(user);
    if (!this.matrix.profilesWriteOwn(user, user.id)) {
      throw new ForbiddenException({
        code: "profile_write_forbidden",
        message: "Cannot edit this profile",
      });
    }
    const parsed = PatchMyProfileBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "profile_invalid_body",
        message: "Invalid profile payload",
      });
    }
    return this.profiles.patchMine(user.id, parsed.data);
  }

  @Patch("settings")
  @Can(MatrixPolicy, "membershipReadHome")
  async patchSettings(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    this.assertMemberClient(user);
    const parsed = PatchMySettingsBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "settings_invalid_body",
        message: "Invalid settings payload",
      });
    }
    return this.profiles.patchSettings(user.id, parsed.data);
  }

  @Post("avatar")
  @HttpCode(201)
  @Can(MatrixPolicy, "filesUploadAvatar")
  async uploadAvatar(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    this.assertMemberClient(user);
    const parsed = UploadFileBodySchema.safeParse(raw);
    if (!parsed.success || parsed.data.kind !== "avatar") {
      throw new BadRequestException({
        code: "avatar_invalid_body",
        message: "Invalid avatar payload",
      });
    }
    return this.profiles.setAvatar(user.id, {
      mime: parsed.data.mime,
      contentBase64: parsed.data.contentBase64,
    });
  }

  @Delete("avatar")
  @HttpCode(200)
  @Can(MatrixPolicy, "filesUploadAvatar")
  async deleteAvatar(@CurrentUser() user: AuthUser) {
    this.assertMemberClient(user);
    return this.profiles.clearAvatar(user.id);
  }

  private assertMemberClient(user: AuthUser) {
    if (!user.id || user.client === "admin") {
      throw new ForbiddenException({
        code: "profile_forbidden",
        message: "Profile is available to members only",
      });
    }
  }
}
