import { Inject, Injectable } from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import { DB, type AppDatabase } from "../../../db/db.module.js";
import { profiles } from "../../../db/schema/profiles.js";

type Tx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export type EnsureMemberProfileInput = {
  userId: string;
  displayName: string;
  about?: string | null;
  profession?: string | null;
  tx: Tx;
};

/**
 * Seed or merge profile fields from an approved application (empty-only merge).
 */
@Injectable()
export class ProfileSeedService {
  constructor(@Inject(DB) private readonly db: AppDatabase) {}

  async ensureMemberProfile(input: EnsureMemberProfileInput): Promise<void> {
    const name = input.displayName.trim().slice(0, 120);
    const fallbackName = name || input.userId.slice(0, 8);

    await input.tx
      .insert(profiles)
      .values({
        userId: input.userId,
        displayName: fallbackName,
        about: input.about?.trim() || null,
        profession: input.profession?.trim() || null,
        visibilityFlags: {},
        language: "ru",
        notificationPrefs: {},
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: profiles.userId });

    const existing = await input.tx
      .select()
      .from(profiles)
      .where(eq(profiles.userId, input.userId))
      .limit(1);
    const row = existing[0];
    if (!row) return;

    const patch: Partial<typeof profiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (!row.displayName?.trim() && name) patch.displayName = name;
    if (!row.about && input.about?.trim()) patch.about = input.about.trim();
    if (!row.profession && input.profession?.trim()) {
      patch.profession = input.profession.trim();
    }
    if (Object.keys(patch).length > 1) {
      await input.tx
        .update(profiles)
        .set(patch)
        .where(eq(profiles.userId, input.userId));
    }
  }

  async getDisplayName(userId: string): Promise<string | null> {
    const rows = await this.db
      .select({ displayName: profiles.displayName })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    return rows[0]?.displayName ?? null;
  }

  async getDisplayNames(userIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (userIds.length === 0) return map;
    const rows = await this.db
      .select({ userId: profiles.userId, displayName: profiles.displayName })
      .from(profiles)
      .where(inArray(profiles.userId, userIds));
    for (const row of rows) {
      map.set(row.userId, row.displayName);
    }
    return map;
  }

  async getVisibilityFlags(userIds: string[]): Promise<Map<string, unknown>> {
    const map = new Map<string, unknown>();
    if (userIds.length === 0) return map;
    const rows = await this.db
      .select({
        userId: profiles.userId,
        visibilityFlags: profiles.visibilityFlags,
      })
      .from(profiles)
      .where(inArray(profiles.userId, userIds));
    for (const row of rows) {
      map.set(row.userId, row.visibilityFlags);
    }
    return map;
  }

  async getAvatarFileIds(userIds: string[]): Promise<Map<string, string | null>> {
    const map = new Map<string, string | null>();
    if (userIds.length === 0) return map;
    const rows = await this.db
      .select({
        userId: profiles.userId,
        avatarFileId: profiles.avatarFileId,
      })
      .from(profiles)
      .where(inArray(profiles.userId, userIds));
    for (const row of rows) {
      map.set(row.userId, row.avatarFileId);
    }
    return map;
  }

  async getNotificationPrefs(userId: string): Promise<{
    eventReminders: boolean;
    webPush: boolean;
    pwaBannerDismissed: boolean;
  }> {
    const rows = await this.db
      .select({ prefs: profiles.notificationPrefs })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    const raw = (rows[0]?.prefs ?? {}) as {
      eventReminders?: unknown;
      webPush?: unknown;
      pwaBannerDismissed?: unknown;
    };
    return {
      eventReminders: raw.eventReminders === false ? false : true,
      webPush: raw.webPush === false ? false : true,
      pwaBannerDismissed: raw.pwaBannerDismissed === true,
    };
  }

  async patchNotificationPrefs(
    userId: string,
    patch: {
      eventReminders?: boolean;
      webPush?: boolean;
      pwaBannerDismissed?: boolean;
    },
  ): Promise<{
    eventReminders: boolean;
    webPush: boolean;
    pwaBannerDismissed: boolean;
  }> {
    const current = await this.getNotificationPrefs(userId);
    const next = {
      eventReminders:
        patch.eventReminders === undefined
          ? current.eventReminders
          : patch.eventReminders,
      webPush: patch.webPush === undefined ? current.webPush : patch.webPush,
      pwaBannerDismissed:
        patch.pwaBannerDismissed === undefined
          ? current.pwaBannerDismissed
          : patch.pwaBannerDismissed,
    };
    await this.db
      .update(profiles)
      .set({ notificationPrefs: next })
      .where(eq(profiles.userId, userId));
    return next;
  }
}
