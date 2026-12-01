import { Controller, ForbiddenException, Get } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { MatrixPolicy, type AuthUser } from "../../access/index.js";
import { ContentService } from "../../content/index.js";
import { EventsService } from "../../events/index.js";
import { MembershipService } from "../../membership/index.js";
import { ProfileSeedService } from "../../profiles/index.js";
import { MemberPublicReadService } from "../application/member-public-read.service.js";

@Controller("v1")
export class HomeController {
  constructor(
    private readonly membership: MembershipService,
    private readonly profiles: ProfileSeedService,
    private readonly events: EventsService,
    private readonly memberRead: MemberPublicReadService,
    private readonly content: ContentService,
  ) {}

  @Get("home")
  @Can(MatrixPolicy, "membershipReadHome")
  async home(@CurrentUser() user: AuthUser) {
    if (!user.id || user.client === "admin") {
      throw new ForbiddenException({
        code: "home_forbidden",
        message: "Home is available to active members only",
      });
    }
    const displayName = await this.profiles.getDisplayName(user.id);
    const base = await this.membership.getHomeForUser(user.id, displayName);
    const upcomingEvents = await this.events.listUpcomingSummaries(user.id);
    const myRating = await this.memberRead.getSummaryForUser(user.id);
    const recentResults = await this.memberRead.recentResults();
    const announcements = await this.content.listPublishedForHome(3);
    return {
      displayName: base.displayName,
      membershipNumber: base.membershipNumber,
      membershipStatus: base.membershipStatus,
      honorary: base.honorary,
      sections: {
        upcomingEvents,
        myRating,
        recentResults,
        announcements,
      },
    };
  }
}
