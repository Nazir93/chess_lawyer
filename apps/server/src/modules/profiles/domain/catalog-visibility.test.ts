import { describe, expect, it } from "vitest";
import {
  canReadCatalogMember,
  isListedInCatalog,
  maskCatalogFields,
} from "./catalog-visibility.js";

const owner = {
  displayName: "Ann",
  avatarFileId: "a1",
  about: "hello",
  profession: "lawyer",
  specialization: "IP",
  externalRating: "1800",
  externalRatingUrl: "https://example.test",
  telegramUsername: "ann",
  visibilityFlags: {
    telegram: false,
    about: false,
    profession: false,
    showInCatalog: true,
  },
};

describe("catalog visibility mask", () => {
  it("hides private fields from members", () => {
    const view = maskCatalogFields(owner, { isAdmin: false });
    expect(view.about).toBeNull();
    expect(view.profession).toBeNull();
    expect(view.specialization).toBeNull();
    expect(view.telegramUsername).toBeNull();
    expect(view.externalRating).toBe("1800");
    expect(view.displayName).toBe("Ann");
  });

  it("shows profession to admin even when flag false", () => {
    const view = maskCatalogFields(owner, { isAdmin: true });
    expect(view.profession).toBe("lawyer");
    expect(view.specialization).toBe("IP");
    expect(view.telegramUsername).toBeNull();
  });

  it("does not leak telegram to admin when the owner hid it (AC-2)", () => {
    const view = maskCatalogFields(owner, { isAdmin: true });
    expect(view.telegramUsername).toBeNull();
  });

  it("shows telegram when the owner flag is on (AC-2)", () => {
    const view = maskCatalogFields(
      { ...owner, visibilityFlags: { ...owner.visibilityFlags, telegram: true } },
      { isAdmin: true },
    );
    expect(view.telegramUsername).toBe("ann");
  });

  it("respects showInCatalog", () => {
    expect(isListedInCatalog({})).toBe(true);
    expect(isListedInCatalog({ showInCatalog: false })).toBe(false);
  });
});

describe("canReadCatalogMember (Q03 self history)", () => {
  it("allows the owner even when hidden from the catalog", () => {
    expect(
      canReadCatalogMember({
        viewerIsAdmin: false,
        viewerUserId: "u1",
        targetUserId: "u1",
        visibilityFlags: { showInCatalog: false },
      }),
    ).toBe(true);
  });

  it("blocks other members when the target is hidden", () => {
    expect(
      canReadCatalogMember({
        viewerIsAdmin: false,
        viewerUserId: "u2",
        targetUserId: "u1",
        visibilityFlags: { showInCatalog: false },
      }),
    ).toBe(false);
  });

  it("allows admins for hidden members", () => {
    expect(
      canReadCatalogMember({
        viewerIsAdmin: true,
        viewerUserId: "admin",
        targetUserId: "u1",
        visibilityFlags: { showInCatalog: false },
      }),
    ).toBe(true);
  });
});
