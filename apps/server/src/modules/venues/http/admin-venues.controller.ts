import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { VenueBodySchema } from "@lcc/contracts";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { VenuesService } from "../application/venues.service.js";

const PatchVenueBodySchema = VenueBodySchema.partial();

@Controller("v1/admin/venues")
export class AdminVenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Get()
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async list(@Query("includeArchived") includeArchived?: string) {
    return this.venues.listAdmin(includeArchived === "1" || includeArchived === "true");
  }

  @Post()
  @HttpCode(201)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async create(@Body() raw: unknown, @CurrentUser() user: AuthUser) {
    const parsed = VenueBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "venue_invalid_body",
        message: "Invalid venue payload",
      });
    }
    return this.venues.create(parsed.data, user.id);
  }

  @Get(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async get(@Param("id") id: string) {
    return this.venues.getAdmin(id);
  }

  @Patch(":id")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async patch(
    @Param("id") id: string,
    @Body() raw: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const parsed = PatchVenueBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "venue_invalid_body",
        message: "Invalid venue patch",
      });
    }
    return this.venues.update(id, parsed.data, user.id);
  }

  @Post(":id/archive")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "venuesManage")
  async archive(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    return this.venues.archive(id, user.id);
  }
}
