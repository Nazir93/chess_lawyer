import { describe, expect, it, vi } from "vitest";
import { RequestIdMiddleware } from "./request-id.middleware.js";
import { resolveRequestId } from "./request-id.js";

describe("resolveRequestId (AC-2)", () => {
  it("keeps a valid incoming UUID", () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    expect(resolveRequestId(id)).toBe(id);
  });

  it("mints a UUID when header is missing or invalid", () => {
    const minted = resolveRequestId(undefined);
    expect(minted).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(resolveRequestId("not-a-uuid")).not.toBe("not-a-uuid");
    expect(resolveRequestId("x".repeat(40))).not.toHaveLength(40);
  });

  it("middleware sets response header and req.requestId", () => {
    const mw = new RequestIdMiddleware();
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const req = {
      headers: { "x-request-id": id },
      requestId: undefined as string | undefined,
    };
    const res = { setHeader: vi.fn() };
    const next = vi.fn();
    mw.use(req, res, next);
    expect(req.requestId).toBe(id);
    expect(res.setHeader).toHaveBeenCalledWith("x-request-id", id);
    expect(next).toHaveBeenCalledOnce();
  });
});
