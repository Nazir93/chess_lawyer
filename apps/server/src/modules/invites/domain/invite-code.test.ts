import { describe, expect, it } from "vitest";
import {
  buildInviteDeepLinks,
  buildInviteStartParam,
  generateInviteCode,
  hashInviteCode,
  inviteCodesEqual,
  parseInviteStartParam,
} from "./invite-code.js";

describe("invite-code", () => {
  // covers: AC-1, AC-8
  it("generates URL-safe codes and stable hashes", () => {
    const code = generateInviteCode();
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeGreaterThanOrEqual(20);
    const h1 = hashInviteCode(code, "pepper");
    const h2 = hashInviteCode(` ${code} `, "pepper");
    expect(inviteCodesEqual(h1, h2)).toBe(true);
    expect(inviteCodesEqual(h1, hashInviteCode(code, "other"))).toBe(false);
  });

  // covers: AC-3, AC-7
  it("roundtrips start_param", () => {
    const code = "AbCdEfGhIjKlMnOp";
    const param = buildInviteStartParam(code);
    expect(param).toBe(`invite_${code}`);
    expect(parseInviteStartParam(param)).toBe(code);
    expect(parseInviteStartParam("nope")).toBeNull();
  });

  // covers: AC-1, AC-7
  it("builds app and telegram deep links", () => {
    const links = buildInviteDeepLinks({
      code: "abc123",
      appOrigin: "https://app.example/",
      botUsername: "@lcc_bot",
    });
    expect(links.startParam).toBe("invite_abc123");
    expect(links.appLink).toBe("https://app.example/?invite=abc123");
    expect(links.telegramLink).toBe("https://t.me/lcc_bot?startapp=invite_abc123");

    const noBot = buildInviteDeepLinks({
      code: "abc123",
      appOrigin: "https://app.example",
      botUsername: "",
    });
    expect(noBot.telegramLink).toBeNull();
  });
});
