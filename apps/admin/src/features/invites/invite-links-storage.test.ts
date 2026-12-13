/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from "vitest";
import {
  clearInviteLinksStorage,
  clearStoredInviteLink,
  readStoredInviteLinks,
  writeStoredInviteLink,
} from "./invite-links-storage.js";

const KEY = "lcc.admin.inviteLinks";

describe("invite-links-storage", () => {
  afterEach(() => {
    clearInviteLinksStorage();
  });

  it("stores and reads links keyed by invite id", () => {
    writeStoredInviteLink("abc", {
      code: "c1",
      appLink: "https://app.test/?invite=c1",
      telegramLink: null,
    });
    const all = readStoredInviteLinks();
    expect(all.abc?.code).toBe("c1");
  });

  it("clears one invite on revoke", () => {
    writeStoredInviteLink("a", {
      code: "x",
      appLink: "https://app/",
      telegramLink: null,
    });
    writeStoredInviteLink("b", {
      code: "y",
      appLink: "https://app/",
      telegramLink: null,
    });
    clearStoredInviteLink("a");
    const all = readStoredInviteLinks();
    expect(all.a).toBeUndefined();
    expect(all.b?.code).toBe("y");
  });

  it("clears entire map on logout helper", () => {
    writeStoredInviteLink("a", {
      code: "x",
      appLink: "https://app/",
      telegramLink: null,
    });
    clearInviteLinksStorage();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it("treats corrupt JSON as empty map (AC-4)", () => {
    sessionStorage.setItem(KEY, "{not-json");
    expect(readStoredInviteLinks()).toEqual({});
  });
});
