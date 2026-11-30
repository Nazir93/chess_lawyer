import { Controller, Header, HttpCode, Post, StreamableFile } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { MembersExportService } from "../application/members-export.service.js";

@Controller("v1/admin/members")
export class AdminMembersExportController {
  constructor(private readonly exportSvc: MembersExportService) {}

  @Post("export")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="members-export.csv"')
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "adminExport")
  async export(@CurrentUser() user: AuthUser) {
    const { csv } = await this.exportSvc.buildCsv(user.id);
    return new StreamableFile(Buffer.from(csv, "utf8"));
  }
}
