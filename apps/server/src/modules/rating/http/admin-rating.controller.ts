import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { z } from "zod";
import { AdminClientPolicy, MatrixPolicy, type AuthUser } from "../../access/index.js";
import { RatingService } from "../application/rating.service.js";

@Controller("v1/admin/rating")
export class AdminRatingController {
  constructor(private readonly rating: RatingService) {}

  @Get("ledger")
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "tournamentsPublish")
  @Header("Cache-Control", "no-store")
  list(@Query("memberId") memberId?: string, @Query("limit") limitRaw?: string) {
    if (memberId !== undefined && memberId !== "") {
      const idOk = z.string().uuid().safeParse(memberId);
      if (!idOk.success) {
        throw new BadRequestException({
          code: "rating_invalid_member",
          message: "memberId must be a uuid",
        });
      }
    }
    let limit: number | undefined;
    if (limitRaw !== undefined) {
      const n = Number(limitRaw);
      if (!Number.isInteger(n) || n < 1) {
        throw new BadRequestException({
          code: "rating_invalid_limit",
          message: "limit must be a positive integer",
        });
      }
      limit = n;
    }
    return this.rating.listLedger({
      memberId: memberId || undefined,
      limit,
    });
  }

  @Post("recalculate")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  @Can(MatrixPolicy, "tournamentsPublish")
  async recalculate(@CurrentUser() user: AuthUser, @Body() raw: unknown) {
    const parsed = z.object({ tournamentId: z.string().uuid() }).safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "rating_invalid_body",
        message: "tournamentId required",
      });
    }
    return this.rating.recalculate(parsed.data.tournamentId, user.id);
  }
}
