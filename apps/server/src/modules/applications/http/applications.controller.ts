import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Patch,
  Post,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PatchApplicationBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ApplicationsService } from "../application/applications.service.js";

@Controller("v1/applications")
export class ApplicationsController {
  constructor(
    private readonly applications: ApplicationsService,
    private readonly matrix: MatrixPolicy,
  ) {}

  @Post()
  @HttpCode(201)
  @Can(MatrixPolicy, "welcome")
  async create(@CurrentUser() user: AuthUser) {
    if (!this.matrix.canOpenApplication(user)) {
      throw new ForbiddenException({
        code: "application_forbidden",
        message: "Cannot open an application in the current status",
      });
    }
    return this.applications.create({
      userId: user.id,
      principalBase: user.principal.base,
    });
  }

  @Get("me")
  @Can(MatrixPolicy, "welcome")
  async me(@CurrentUser() user: AuthUser) {
    return this.applications.getMine(user.id);
  }

  @Patch("me")
  @Can(MatrixPolicy, "welcome")
  async patch(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    this.assertWriteOwn(user);
    const parsed = PatchApplicationBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "validation_error",
        message: "Invalid application patch",
      });
    }
    return this.applications.patchMine(user.id, parsed.data);
  }

  @Post("me/submit")
  @HttpCode(200)
  @Can(MatrixPolicy, "welcome")
  async submit(@CurrentUser() user: AuthUser) {
    this.assertWriteOwn(user);
    return this.applications.submitMine(user.id);
  }

  @Post("me/withdraw")
  @HttpCode(200)
  @Can(MatrixPolicy, "welcome")
  async withdraw(@CurrentUser() user: AuthUser) {
    this.assertWriteOwn(user);
    return this.applications.withdrawMine(user.id);
  }

  private assertWriteOwn(user: AuthUser) {
    if (!this.matrix.applicationsWriteOwn(user, user.id)) {
      throw new ForbiddenException({
        code: "application_forbidden",
        message: "Cannot modify this application",
      });
    }
  }
}
