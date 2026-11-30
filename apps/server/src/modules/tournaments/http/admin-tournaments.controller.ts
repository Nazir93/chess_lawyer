import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { z } from "zod";
import { AdminClientPolicy, type AuthUser } from "../../access/index.js";
import { TournamentsService } from "../application/tournaments.service.js";

const GameResultSchema = z.enum([
  "white_win",
  "black_win",
  "draw",
  "forfeit_white",
  "forfeit_black",
  "bye",
]);

const PutGamesBodySchema = z.object({
  games: z.array(
    z.object({
      roundNo: z.number().int().nullable(),
      boardNo: z.number().int().nullable().optional(),
      whiteMemberId: z.string().uuid().nullable(),
      blackMemberId: z.string().uuid().nullable(),
      result: GameResultSchema,
    }),
  ),
});

const ImportCsvBodySchema = z.object({
  csv: z.string().min(1).max(500_000),
});

@Controller("v1/admin/tournaments")
export class AdminTournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Get(":eventId")
  @Can(AdminClientPolicy, "adminSession")
  @Header("Cache-Control", "no-store")
  get(@CurrentUser() user: AuthUser, @Param("eventId") eventId: string) {
    return this.tournaments.getAdminDetail(user, eventId);
  }

  @Put(":eventId/games")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
  async putGames(
    @CurrentUser() user: AuthUser,
    @Param("eventId") eventId: string,
    @Body() raw: unknown,
  ) {
    const parsed = PutGamesBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "tournament_invalid_body",
        message: "Invalid games payload",
      });
    }
    return this.tournaments.putGames(user, eventId, parsed.data.games);
  }

  @Post(":eventId/import")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
  async importCsv(
    @CurrentUser() user: AuthUser,
    @Param("eventId") eventId: string,
    @Body() raw: unknown,
  ) {
    const parsed = ImportCsvBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "tournament_invalid_csv_body",
        message: "csv required",
      });
    }
    return this.tournaments.importCsv(user, eventId, parsed.data.csv);
  }

  @Post(":eventId/validate")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
  validate(@CurrentUser() user: AuthUser, @Param("eventId") eventId: string) {
    return this.tournaments.validate(user, eventId);
  }

  @Post(":eventId/submit")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSession")
  submit(@CurrentUser() user: AuthUser, @Param("eventId") eventId: string) {
    return this.tournaments.submit(user, eventId);
  }

  @Post(":eventId/publish")
  @HttpCode(200)
  @Can(AdminClientPolicy, "adminSurface")
  publish(@CurrentUser() user: AuthUser, @Param("eventId") eventId: string) {
    return this.tournaments.publish(user, eventId);
  }
}
