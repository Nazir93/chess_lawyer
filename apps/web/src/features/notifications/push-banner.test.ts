import { describe, expect, it } from "vitest";
import { inboxPushBannerKind } from "./push-banner.js";

describe("inboxPushBannerKind (S16)", () => {
  it("hides when push already on", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: true,
        pushSupported: true,
        standalone: true,
        pushSubscribed: true,
      }),
    ).toBe("hidden");
  });

  it("asks to install when not standalone and Push exists", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: true,
        pushSupported: true,
        standalone: false,
        pushSubscribed: false,
      }),
    ).toBe("install");
  });

  it("asks to install on iOS even when Push API is absent in a tab", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: true,
        pushSupported: false,
        standalone: false,
        pushSubscribed: false,
        iosLike: true,
      }),
    ).toBe("install");
  });

  it("asks to enable push when installed", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: true,
        pushSupported: true,
        standalone: true,
        pushSubscribed: false,
      }),
    ).toBe("enable");
  });

  it("hides when user disabled web push pref", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: false,
        pushSupported: true,
        standalone: false,
        pushSubscribed: false,
        iosLike: true,
      }),
    ).toBe("hidden");
  });

  it("hides on desktop tabs without Push and without iOS", () => {
    expect(
      inboxPushBannerKind({
        webPushPref: true,
        pushSupported: false,
        standalone: false,
        pushSubscribed: false,
        iosLike: false,
      }),
    ).toBe("hidden");
  });
});
