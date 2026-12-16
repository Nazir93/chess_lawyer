import { Inject, Injectable, NotFoundException, Optional } from "@nestjs/common";
import { and, asc, eq, gt, ilike, sql } from "drizzle-orm";
import type { MemberRatingSummary } from "@lcc/contracts";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { users } from "../../../db/schema/auth.js";
import { memberships } from "../../../db/schema/membership.js";
import { profiles } from "../../../db/schema/profiles.js";
import type { AuthUser } from "../../access/index.js";
import {
  canOpenCatalogDetail,
  maskCatalogFields,
} from "../domain/catalog-visibility.js";
import { MEMBER_RATING_PORT, type MemberRatingPort } from "./member-rating.port.js";

const FALLBACK_RATING: MemberRatingSummary = {
  rating: 1200,
  provisional: true,
  delta: null,
  wins: 0,
  draws: 0,
  losses: 0,
  ratedGamesCount: 0,
  tournamentsCount: 0,
};

function viewerIsAdmin(user: AuthUser): boolean {
  return user.principal.roles.some(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
}

@Injectable()
export class CatalogService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    @Optional()
    @Inject(MEMBER_RATING_PORT)
    private readonly memberRating: MemberRatingPort | null,
  ) {}

  async list(input: {
    viewer: AuthUser;
    q?: string;
    specialization?: string;
    limit: number;
    cursor?: string | null;
  }) {
    const limit = Math.min(Math.max(input.limit, 1), 50);
    const conditions = [
      eq(memberships.status, "active"),
      sql`coalesce((${profiles.visibilityFlags}->>'showInCatalog')::boolean, true) = true`,
    ];
    if (input.q?.trim()) {
      conditions.push(ilike(profiles.displayName, `%${input.q.trim()}%`));
    }
    if (input.specialization?.trim()) {
      conditions.push(
        ilike(profiles.specialization, `%${input.specialization.trim()}%`),
      );
    }
    if (input.cursor) {
      conditions.push(gt(profiles.userId, input.cursor));
    }

    const rows = await this.db
      .select({
        userId: profiles.userId,
        displayName: profiles.displayName,
        avatarFileId: profiles.avatarFileId,
        about: profiles.about,
        profession: profiles.profession,
        specialization: profiles.specialization,
        externalRating: profiles.externalRating,
        externalRatingUrl: profiles.externalRatingUrl,
        visibilityFlags: profiles.visibilityFlags,
        telegramUsername: users.telegramUsername,
      })
      .from(profiles)
      .innerJoin(memberships, eq(memberships.userId, profiles.userId))
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(and(...conditions))
      .orderBy(asc(profiles.userId))
      .limit(limit + 1);

    const page = rows.slice(0, limit);
    const admin = viewerIsAdmin(input.viewer);
    const items = page.map((row) => {
      const masked = maskCatalogFields(row, { isAdmin: admin });
      return {
        userId: row.userId,
        displayName: masked.displayName,
        avatarUrl: masked.avatarFileId
          ? `/v1/files/${masked.avatarFileId}/content`
          : null,
        profession: masked.profession,
        specialization: masked.specialization,
      };
    });
    const nextCursor =
      rows.length > limit ? (page[page.length - 1]?.userId ?? null) : null;
    return { items, nextCursor };
  }

  async getOne(input: { viewer: AuthUser; userId: string }) {
    const rows = await this.db
      .select({
        userId: profiles.userId,
        displayName: profiles.displayName,
        avatarFileId: profiles.avatarFileId,
        about: profiles.about,
        profession: profiles.profession,
        specialization: profiles.specialization,
        externalRating: profiles.externalRating,
        externalRatingUrl: profiles.externalRatingUrl,
        visibilityFlags: profiles.visibilityFlags,
        telegramUsername: users.telegramUsername,
        membershipStatus: memberships.status,
      })
      .from(profiles)
      .innerJoin(memberships, eq(memberships.userId, profiles.userId))
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.userId, input.userId))
      .limit(1);
    const row = rows[0];
    const admin = viewerIsAdmin(input.viewer);
    if (
      !row ||
      !canOpenCatalogDetail({
        membershipStatus: row.membershipStatus,
        viewerIsAdmin: admin,
        viewerUserId: input.viewer.id,
        targetUserId: input.userId,
        visibilityFlags: row.visibilityFlags,
      })
    ) {
      throw new NotFoundException({
        code: "catalog_member_not_found",
        message: "Member not found",
      });
    }
    const masked = maskCatalogFields(row, { isAdmin: admin });
    const extras = await this.memberRating?.getCatalogExtras(row.userId, input.viewer);
    return {
      userId: row.userId,
      ...masked,
      avatarUrl: masked.avatarFileId
        ? `/v1/files/${masked.avatarFileId}/content`
        : null,
      rating: extras?.rating ?? FALLBACK_RATING,
      tournamentHistory: extras?.tournamentHistory ?? [],
      games: extras?.games ?? [],
    };
  }
}
