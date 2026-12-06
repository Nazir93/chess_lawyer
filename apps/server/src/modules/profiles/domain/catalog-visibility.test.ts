import { describe, expect, it } from "vitest";
import { isListedInCatalog, maskCatalogFields } from "./catalog-visibility.js";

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

  it("respects showInCatalog", () => {
    expect(isListedInCatalog({})).toBe(true);
    expect(isListedInCatalog({ showInCatalog: false })).toBe(false);
  });
});
