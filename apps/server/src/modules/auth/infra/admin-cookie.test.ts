import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_COOKIE,
  APP_SESSION_COOKIE,
  adminCookieName,
  appCookieName,
  isAdminRequestHost,
  serializeAdminSessionCookie,
} from "./admin-cookie.js";

describe("session cookie names", () => {
  it("uses __Host- names when Secure is on", () => {
    expect(appCookieName(true)).toBe(APP_SESSION_COOKIE);
    expect(adminCookieName(true)).toBe(ADMIN_SESSION_COOKIE);
    expect(serializeAdminSessionCookie("tok", 60, true)).toContain(
      `${ADMIN_SESSION_COOKIE}=`,
    );
    expect(serializeAdminSessionCookie("tok", 60, true)).toContain("Secure");
  });

  it("drops __Host- prefix when Secure is off (local HTTP)", () => {
    expect(appCookieName(false)).toBe("lcc_app");
    expect(adminCookieName(false)).toBe("lcc_admin");
    const cookie = serializeAdminSessionCookie("tok", 60, false);
    expect(cookie).toContain("lcc_admin=");
    expect(cookie).not.toContain("__Host-");
    expect(cookie).not.toContain("Secure");
  });
});

describe("isAdminRequestHost", () => {
  it("matches admin subdomain", () => {
    expect(isAdminRequestHost("admin.example.com", "https://admin.example.com")).toBe(
      true,
    );
  });

  it("distinguishes local app vs admin ports", () => {
    expect(isAdminRequestHost("127.0.0.1:5174", "http://127.0.0.1:5174")).toBe(true);
    expect(isAdminRequestHost("127.0.0.1:5173", "http://127.0.0.1:5174")).toBe(false);
    expect(isAdminRequestHost("localhost:5173", "http://127.0.0.1:5174")).toBe(false);
  });
});
