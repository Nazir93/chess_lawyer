import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import type {
  MemberRatingSummary,
  MyProfile,
  PatchMyProfileBody,
  PatchMySettingsBody,
} from "@lcc/contracts";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { memberships } from "../../../db/schema/membership.js";
import { erasureRequests, profiles } from "../../../db/schema/profiles.js";
import { FilesService } from "../../files/index.js";
import {
  mergeVisibilityFlags,
  normalizeVisibilityFlags,
} from "../domain/visibility.js";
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

type Prefs = {
  eventReminders: boolean;
  webPush: boolean;
  pwaBannerDismissed: boolean;
};

function normalizePrefs(raw: unknown): Prefs {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    eventReminders: o.eventReminders === false ? false : true,
    webPush: o.webPush === false ? false : true,
    pwaBannerDismissed: o.pwaBannerDismissed === true,
  };
}

@Injectable()
export class ProfileService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly files: FilesService,
    @Optional()
    @Inject(MEMBER_RATING_PORT)
    private readonly memberRating: MemberRatingPort | null,
  ) {}

  async getMine(userId: string): Promise<MyProfile> {
    const row = await this.requireProfile(userId);
    const membership = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, userId))
      .limit(1);
    const m = membership[0];
    if (!m) {
      throw new NotFoundException({
        code: "membership_not_found",
        message: "Membership not found",
      });
    }
    const openErasure = await this.db
      .select()
      .from(erasureRequests)
      .where(
        and(
          eq(erasureRequests.userId, userId),
          inArray(erasureRequests.status, ["requested", "in_progress"]),
        ),
      )
      .limit(1);
    const erasure = openErasure[0]
      ? {
          id: openErasure[0].id,
          status: openErasure[0].status,
          dueAt: openErasure[0].dueAt.toISOString(),
        }
      : null;

    return {
      displayName: row.displayName,
      about: row.about,
      profession: row.profession,
      specialization: row.specialization,
      externalRating: row.externalRating,
      externalRatingUrl: row.externalRatingUrl,
      avatarFileId: row.avatarFileId,
      avatarUrl: row.avatarFileId ? `/v1/files/${row.avatarFileId}/content` : null,
      visibilityFlags: normalizeVisibilityFlags(row.visibilityFlags),
      language: row.language,
      notificationPrefs: normalizePrefs(row.notificationPrefs),
      membershipNumber: m.number,
      membershipStatus: m.status as "active" | "suspended" | "terminated",
      honorary: m.honorary,
      rating: (await this.memberRating?.getSummaryForUser(userId)) ?? FALLBACK_RATING,
      erasure,
    };
  }

  async patchMine(userId: string, body: PatchMyProfileBody): Promise<MyProfile> {
    await this.requireProfile(userId);
    const patch: Partial<typeof profiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (body.displayName !== undefined) {
      const name = body.displayName.trim();
      if (!name) {
        throw new BadRequestException({
          code: "profile_invalid_name",
          message: "displayName required",
        });
      }
      patch.displayName = name;
    }
    if (body.about !== undefined) {
      patch.about = body.about === null ? null : body.about.trim() || null;
    }
    if (body.profession !== undefined) {
      patch.profession =
        body.profession === null ? null : body.profession.trim() || null;
    }
    if (body.specialization !== undefined) {
      patch.specialization =
        body.specialization === null ? null : body.specialization.trim() || null;
    }
    if (body.externalRating !== undefined) {
      patch.externalRating =
        body.externalRating === null ? null : body.externalRating.trim() || null;
    }
    if (body.externalRatingUrl !== undefined) {
      patch.externalRatingUrl =
        body.externalRatingUrl === null ? null : body.externalRatingUrl.trim() || null;
    }
    await this.db.update(profiles).set(patch).where(eq(profiles.userId, userId));
    return this.getMine(userId);
  }

  async patchSettings(userId: string, body: PatchMySettingsBody): Promise<MyProfile> {
    const row = await this.requireProfile(userId);
    const nextFlags = mergeVisibilityFlags(row.visibilityFlags, body.visibilityFlags);
    const currentPrefs = normalizePrefs(row.notificationPrefs);
    const nextPrefs: Prefs = {
      eventReminders:
        body.notificationPrefs?.eventReminders === undefined
          ? currentPrefs.eventReminders
          : Boolean(body.notificationPrefs.eventReminders),
      webPush:
        body.notificationPrefs?.webPush === undefined
          ? currentPrefs.webPush
          : Boolean(body.notificationPrefs.webPush),
      pwaBannerDismissed:
        body.pwaBannerDismissed !== undefined
          ? Boolean(body.pwaBannerDismissed)
          : body.notificationPrefs?.pwaBannerDismissed === undefined
            ? currentPrefs.pwaBannerDismissed
            : Boolean(body.notificationPrefs.pwaBannerDismissed),
    };
    const patch: Partial<typeof profiles.$inferInsert> = {
      visibilityFlags: nextFlags,
      notificationPrefs: nextPrefs,
      updatedAt: new Date(),
    };
    if (body.language !== undefined) {
      patch.language = body.language;
    }
    await this.db.update(profiles).set(patch).where(eq(profiles.userId, userId));
    return this.getMine(userId);
  }

  async setAvatar(
    userId: string,
    input: { mime: string; contentBase64: string },
  ): Promise<MyProfile> {
    const row = await this.requireProfile(userId);
    const uploaded = await this.files.upload({
      actorId: userId,
      kind: "avatar",
      mime: input.mime,
      contentBase64: input.contentBase64,
    });
    const previous = row.avatarFileId;
    await this.db
      .update(profiles)
      .set({ avatarFileId: uploaded.id, updatedAt: new Date() })
      .where(eq(profiles.userId, userId));
    if (previous && previous !== uploaded.id) {
      await this.files.softDelete(previous, userId);
    }
    return this.getMine(userId);
  }

  async clearAvatar(userId: string): Promise<MyProfile> {
    const row = await this.requireProfile(userId);
    const previous = row.avatarFileId;
    await this.db
      .update(profiles)
      .set({ avatarFileId: null, updatedAt: new Date() })
      .where(eq(profiles.userId, userId));
    if (previous) {
      await this.files.softDelete(previous, userId);
    }
    return this.getMine(userId);
  }

  private async requireProfile(userId: string) {
    const rows = await this.db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      throw new NotFoundException({
        code: "profile_not_found",
        message: "Profile not found",
      });
    }
    return row;
  }
}
