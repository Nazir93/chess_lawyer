import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { PatchErasureRequestBodySchema } from "@lcc/contracts";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ErasureFulfillService } from "../application/erasure-fulfill.service.js";

@Controller()
export class ErasureController {
  constructor(private readonly erasure: ErasureFulfillService) {}

  @Post("v1/me/erasure-request")
  @Can(MatrixPolicy, "welcome")
  async request(@CurrentUser() user: AuthUser) {
    return this.erasure.createRequest(user.id);
  }

  @Get("v1/admin/erasure-requests")
  @Header("Cache-Control", "no-store")
  @Can(MatrixPolicy, "erasureFulfill")
  async listAdmin() {
    return this.erasure.listOpen();
  }

  @Patch("v1/admin/erasure-requests/:id")
  @Header("Cache-Control", "no-store")
  @Can(MatrixPolicy, "erasureFulfill")
  async patchAdmin(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() raw: unknown,
  ) {
    const parsed = PatchErasureRequestBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new UnprocessableEntityException({
        code: "erasure_invalid_body",
        message: "Invalid body",
      });
    }
    return this.erasure.patch(id, parsed.data, user.id);
  }
}
