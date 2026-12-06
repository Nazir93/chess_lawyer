import { ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { InitDataReplayStore } from "./initdata-replay.store.js";

function mockRedis(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    status: "ready",
    connect: vi.fn(),
    set: vi.fn(),
    get: vi.fn(),
    del: vi.fn(),
    ...overrides,
  };
}

describe("InitDataReplayStore", () => {
  it("acquires a new hash with SET NX", async () => {
    const redis = mockRedis({
      set: vi.fn().mockResolvedValue("OK"),
    });
    const store = new InitDataReplayStore(redis as never);
    await expect(store.tryBegin("abc", 60)).resolves.toBe("acquired");
  });

  it("reports exists when SET NX misses", async () => {
    const redis = mockRedis({
      set: vi.fn().mockResolvedValue(null),
    });
    const store = new InitDataReplayStore(redis as never);
    await expect(store.tryBegin("abc", 60)).resolves.toBe("exists");
  });

  it("maps Redis failures to auth_unavailable 503", async () => {
    const redis = mockRedis({
      set: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")),
    });
    const store = new InitDataReplayStore(redis as never);
    await expect(store.tryBegin("abc", 60)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    try {
      await store.tryBegin("abc", 60);
    } catch (error) {
      const response = (error as ServiceUnavailableException).getResponse();
      expect(response).toMatchObject({ code: "auth_unavailable" });
    }
  });

  it("releaseByUserId clears only requested kinds", async () => {
    const redis = mockRedis({
      get: vi.fn().mockResolvedValue("cafebabe"),
      del: vi.fn().mockResolvedValue(1),
    });
    const store = new InitDataReplayStore(redis as never);
    await store.releaseByUserId("user-1", ["tglogin"]);
    expect(redis.del).toHaveBeenCalledWith("auth:tglogin:cafebabe");
    expect(redis.del).toHaveBeenCalledWith("auth:tglogin:user:user-1");
    expect(redis.del).not.toHaveBeenCalledWith(expect.stringContaining("initdata"));
  });
});
