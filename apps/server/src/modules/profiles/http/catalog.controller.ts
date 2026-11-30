import { Controller, Get, Param, Query } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { z } from "zod";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { CatalogService } from "../application/catalog.service.js";

const listQuerySchema = z.object({
  q: z.string().max(120).optional(),
  specialization: z.string().max(120).optional(),
  limit: z.coerce.number().int().positive().max(50).optional(),
  cursor: z.string().uuid().optional(),
});

@Controller("v1/catalog/members")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @Can(MatrixPolicy, "profilesReadCatalog")
  async list(@Query() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = listQuerySchema.safeParse(raw ?? {});
    const q = parsed.success ? parsed.data : {};
    return this.catalog.list({
      viewer: user,
      q: q.q,
      specialization: q.specialization,
      limit: q.limit ?? 30,
      cursor: q.cursor ?? null,
    });
  }

  @Get(":userId")
  @Can(MatrixPolicy, "profilesReadPublic")
  async one(@Param("userId") userId: string, @CurrentUser() user: AuthUser) {
    return this.catalog.getOne({ viewer: user, userId });
  }
}
