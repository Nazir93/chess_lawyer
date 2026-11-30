import { describe, expect, it } from "vitest";
import {
  claimInviteAutoSubmit,
  codeFromQuery,
  codeFromStartParam,
  resolveIncomingInviteCode,
} from "./parse.js";

describe("invite parse helpers", () => {
  // covers: AC-7
  it("reads invite_<code> start param", () => {
    expect(codeFromStartParam("invite_abcXYZ")).toBe("abcXYZ");
    expect(codeFromStartParam("invite_")).toBeNull();
    expect(codeFromStartParam("other")).toBeNull();
  });

  // covers: AC-7
  it("reads ?invite= query", () => {
    expect(codeFromQuery("?invite=secret1")).toBe("secret1");
    expect(codeFromQuery("?foo=1")).toBeNull();
  });

  // covers: AC-7
  it("prefers startParam over query", () => {
    expect(
      resolveIncomingInviteCode({
        startParam: "invite_fromTg",
        search: "?invite=fromQuery",
      }),
    ).toBe("fromTg");
  });

  // covers: AC-7 (one-shot auto submit)
  it("claims auto-submit once per code", () => {
    const store = new Map<string, string>();
    const mock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      clear: () => store.clear(),
    };
    Object.defineProperty(globalThis, "sessionStorage", {
      value: mock,
      configurable: true,
    });
    expect(claimInviteAutoSubmit("once")).toBe(true);
    expect(claimInviteAutoSubmit("once")).toBe(false);
    expect(claimInviteAutoSubmit("other")).toBe(true);
  });
});
