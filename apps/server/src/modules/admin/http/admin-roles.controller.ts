import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Res,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { AssignAdminRoleBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { AdminRolesService } from "../application/admin-roles.service.js";

type ResWithStatus = { status: (code: number) => void };

@Controller("v1/admin/roles")
export class AdminRolesController {
  constructor(
    private readonly roles: AdminRolesService,
    private readonly profiles: ProfileSeedService,
  ) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "adminAssignRoles")
  async list() {
    const rows = await this.roles.list();
    const ids = [
      ...new Set(
        rows.flatMap((r) =>
          [r.userId, r.grantedBy].filter((id): id is string => Boolean(id)),
        ),
      ),
    ];
    const names = await this.profiles.getDisplayNames(ids);
    return {
      items: rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        displayName: names.get(r.userId) ?? "",
        role: r.role,
        grantedAt: r.grantedAt.toISOString(),
        grantedBy: r.grantedBy,
        grantedByDisplayName: r.grantedBy ? (names.get(r.grantedBy) ?? "") : "",
      })),
    };
  }

  @Post()
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "adminAssignRoles")
  async assign(
    @CurrentUser() user: AuthUser,
    @Body() raw: unknown,
    @Res({ passthrough: true }) res: ResWithStatus,
  ) {
    const parsed = AssignAdminRoleBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnprocessableEntityException({
        code: "validation_error",
        message: "Invalid role assign body",
        details: parsed.error.flatten(),
      });
    }
    const body = parsed.data;
    const result = await this.roles.assign({
      userId: body.userId,
      role: body.role,
      grantedBy: user.id,
    });
    res.status(result.created ? 201 : 200);
    const names = await this.profiles.getDisplayNames(
      [result.record.userId, result.record.grantedBy ?? ""].filter(Boolean),
    );
    return {
      id: result.record.id,
      userId: result.record.userId,
      displayName: names.get(result.record.userId) ?? "",
      role: result.record.role,
      grantedAt: result.record.grantedAt.toISOString(),
      grantedBy: result.record.grantedBy,
      grantedByDisplayName: result.record.grantedBy
        ? (names.get(result.record.grantedBy) ?? "")
        : "",
    };
  }

  @Delete(":roleId")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "adminAssignRoles")
  async revoke(@CurrentUser() user: AuthUser, @Param("roleId") roleId: string) {
    await this.roles.revoke(roleId, user.id);
    return { ok: true as const };
  }
}
