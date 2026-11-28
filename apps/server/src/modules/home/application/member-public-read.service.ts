import { Injectable } from "@nestjs/common";
import type {
  MemberGameHistoryItem,
  MemberRatingSummary,
  MemberTournamentHistoryItem,
} from "@lcc/contracts";
import type { AuthUser } from "../../access/index.js";
import { MembershipService } from "../../membership/index.js";
import type { MemberRatingPort } from "../../profiles/index.js";
import { RatingService } from "../../rating/index.js";
import { TournamentsService } from "../../tournaments/index.js";

@Injectable()
export class MemberPublicReadService implements MemberRatingPort {
  constructor(
    private readonly rating: RatingService,
    private readonly tournaments: TournamentsService,
    private readonly membership: MembershipService,
  ) {}

  getSummaryForMembership(membershipId: string): Promise<MemberRatingSummary> {
    return this.rating.getMemberSummary(membershipId);
  }

  async getSummaryForUser(userId: string): Promise<MemberRatingSummary | null> {
    const membershipId = await this.membership.findIdByUserId(userId);
    if (!membershipId) return null;
    return this.rating.getMemberSummary(membershipId);
  }

  async getCatalogExtras(
    userId: string,
    viewer: AuthUser,
  ): Promise<{
    rating: MemberRatingSummary;
    tournamentHistory: MemberTournamentHistoryItem[];
    games: MemberGameHistoryItem[];
  } | null> {
    const membershipId = await this.membership.findIdByUserId(userId);
    if (!membershipId) return null;
    const rating = await this.rating.getMemberSummary(membershipId);
    const history = await this.tournaments.listMemberHistory({
      memberId: membershipId,
      viewer,
      maxTournaments: 20,
      maxGames: 50,
    });
    const withDelta = await this.rating.attachHistoryDeltas(
      membershipId,
      history.tournaments,
    );
    return {
      rating,
      tournamentHistory: withDelta,
      games: history.games,
    };
  }

  async recentResults() {
    return this.tournaments.getLatestPublishedTop3();
  }
}
