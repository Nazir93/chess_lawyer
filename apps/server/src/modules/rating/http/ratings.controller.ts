import { BadRequestException, Controller, Get, Header, Query } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { RatingService } from "../application/rating.service.js";

@Controller("v1/ratings")
export class RatingsController {
  constructor(private readonly rating: RatingService) {}

  @Get()
  @Can(MatrixPolicy, "membershipReadHome")
  @Header("Cache-Control", "no-store")
  list(
    @CurrentUser() user: AuthUser,
    @Query("limit") limitRaw?: string,
    @Query("cursor") cursor?: string,
  ) {
    let limit = 50;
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
    const viewerIsAdmin = user.principal.roles.some(
      (r) =>
        r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
    );
    return this.rating.listLeaderboard({
      limit,
      cursor: cursor?.trim() || null,
      viewerIsAdmin,
    });
  }
}
