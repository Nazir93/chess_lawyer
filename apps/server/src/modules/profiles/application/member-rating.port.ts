import type {
  MemberGameHistoryItem,
  MemberRatingSummary,
  MemberTournamentHistoryItem,
} from "@lcc/contracts";
import type { AuthUser } from "../../access/index.js";

/** DI token: implemented by home facade so profiles never imports rating. */
export const MEMBER_RATING_PORT = Symbol("MEMBER_RATING_PORT");

export type MemberRatingPort = {
  getSummaryForMembership(membershipId: string): Promise<MemberRatingSummary>;
  getSummaryForUser(userId: string): Promise<MemberRatingSummary | null>;
  getCatalogExtras(
    userId: string,
    viewer: AuthUser,
  ): Promise<{
    rating: MemberRatingSummary;
    tournamentHistory: MemberTournamentHistoryItem[];
    games: MemberGameHistoryItem[];
  } | null>;
};
