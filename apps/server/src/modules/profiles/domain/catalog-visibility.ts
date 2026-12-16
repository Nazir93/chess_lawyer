import { normalizeVisibilityFlags, type VisibilityFlags } from "./visibility.js";

export type CatalogOwnerFields = {
  displayName: string;
  avatarFileId: string | null;
  about: string | null;
  profession: string | null;
  specialization: string | null;
  externalRating: string | null;
  externalRatingUrl: string | null;
  telegramUsername: string | null;
  visibilityFlags: unknown;
};

export type CatalogPublicView = {
  displayName: string;
  avatarFileId: string | null;
  about: string | null;
  profession: string | null;
  specialization: string | null;
  externalRating: string | null;
  externalRatingUrl: string | null;
  telegramUsername: string | null;
};

export function maskCatalogFields(
  owner: CatalogOwnerFields,
  viewer: { isAdmin: boolean },
): CatalogPublicView {
  const flags: VisibilityFlags = normalizeVisibilityFlags(owner.visibilityFlags);
  const showProfession = flags.profession || viewer.isAdmin;
  return {
    displayName: owner.displayName,
    avatarFileId: owner.avatarFileId,
    about: flags.about ? owner.about : null,
    profession: showProfession ? owner.profession : null,
    specialization: showProfession ? owner.specialization : null,
    externalRating: owner.externalRating,
    externalRatingUrl: owner.externalRatingUrl,
    telegramUsername: flags.telegram ? owner.telegramUsername : null,
  };
}

export function isListedInCatalog(visibilityFlags: unknown): boolean {
  return normalizeVisibilityFlags(visibilityFlags).showInCatalog;
}

/** Catalog detail: listed members, admins, or the owner reading themselves (Q03 history). */
export function canReadCatalogMember(opts: {
  viewerIsAdmin: boolean;
  viewerUserId: string;
  targetUserId: string;
  visibilityFlags: unknown;
}): boolean {
  if (opts.viewerIsAdmin) return true;
  if (opts.viewerUserId === opts.targetUserId) return true;
  return isListedInCatalog(opts.visibilityFlags);
}

/**
 * Public catalog is active + listed only.
 * Admin dossier (0072 AC-3) may open suspended/terminated members.
 */
export function canOpenCatalogDetail(opts: {
  membershipStatus: string | null | undefined;
  viewerIsAdmin: boolean;
  viewerUserId: string;
  targetUserId: string;
  visibilityFlags: unknown;
}): boolean {
  if (!opts.membershipStatus) return false;
  if (!opts.viewerIsAdmin && opts.membershipStatus !== "active") return false;
  return canReadCatalogMember({
    viewerIsAdmin: opts.viewerIsAdmin,
    viewerUserId: opts.viewerUserId,
    targetUserId: opts.targetUserId,
    visibilityFlags: opts.visibilityFlags,
  });
}
