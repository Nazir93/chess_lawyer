import { Controller, ForbiddenException, Get } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { CardService } from "../application/card.service.js";

@Controller("v1/me")
export class CardController {
  constructor(
    private readonly cards: CardService,
    private readonly matrix: MatrixPolicy,
  ) {}

  @Get("card")
  @Can(MatrixPolicy, "membershipReadHome")
  async card(@CurrentUser() user: AuthUser) {
    if (!user.id || user.client === "admin") {
      throw new ForbiddenException({
        code: "card_forbidden",
        message: "Card is available to members only",
      });
    }
    if (!this.matrix.membershipReadOwnCard(user, user.id)) {
      throw new ForbiddenException({
        code: "card_forbidden",
        message: "Card is available to active members only",
      });
    }
    return this.cards.getMine(user.id);
  }
}
