import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  StreamableFile,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { UploadFileBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { FilesService } from "../application/files.service.js";

@Controller("v1/files")
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly matrix: MatrixPolicy,
  ) {}

  /** Venue covers from admin. Member avatars use POST /v1/profile/avatar. */
  @Post()
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "filesUploadVenue")
  async upload(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = UploadFileBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "file_invalid_body",
        message: "Invalid upload payload",
      });
    }
    if (parsed.data.kind !== "venue") {
      throw new BadRequestException({
        code: "file_kind_unsupported",
        message: "Use profile avatar endpoint for kind=avatar",
      });
    }
    if (!this.matrix.filesUploadVenue(user)) {
      throw new ForbiddenException({
        code: "file_upload_forbidden",
        message: "Upload not allowed",
      });
    }
    return this.files.upload({
      actorId: user.id,
      kind: parsed.data.kind,
      mime: parsed.data.mime,
      contentBase64: parsed.data.contentBase64,
    });
  }

  @Get(":id/url")
  @Can(MatrixPolicy, "venuesRead")
  async url(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.files.signedUrl({ fileId: id, actorId: user.id });
  }

  @Get(":id/content")
  @Can(MatrixPolicy, "venuesRead")
  @Header("Cache-Control", "private, max-age=60")
  async content(@Param("id") id: string) {
    const { mime, body } = await this.files.readContent(id);
    return new StreamableFile(body, { type: mime });
  }

  @Delete(":id")
  @HttpCode(204)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async remove(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    await this.files.softDelete(id, user.id);
  }
}
