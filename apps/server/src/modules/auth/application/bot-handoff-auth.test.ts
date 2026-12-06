import { describe, expect, it, vi } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { MiniAppAuthService } from "./miniapp-auth.service.js";
import { issueBotHandoff } from "../domain/bot-handoff.js";

const BOT = "123456:ABC-handoff-test";

describe("MiniAppAuthService.authenticateHandoff (0052)", () => {
  it("consumes a token once via replay store", async () => {
    const token = issueBotHandoff(9000000004, BOT, Date.now());
    const replay = {
      tryBegin: vi
        .fn()
        .mockResolvedValueOnce("acquired")
        .mockResolvedValueOnce("exists"),
      bindUser: vi.fn(),
      release: vi.fn(),
    };
    const signIn = { signIn: vi.fn() };
    const principals = {
      loadByUserId: vi.fn().mockResolvedValue({ base: "member" }),
    };
    const config = {
      get: vi.fn((key: string) => {
        if (key === "TELEGRAM_BOT_TOKEN") return BOT;
        return undefined;
      }),
    };
    const db = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: "u1" }]),
          }),
        }),
      }),
    };
    const service = new MiniAppAuthService(
      config as never,
      {} as never,
      replay as never,
      signIn as never,
      principals as never,
      db as never,
    );

    // Bypass ensureSuperadmin DB path: stub private via prototype if needed.
    vi.spyOn(service as never, "upsertUser" as never).mockResolvedValue("u1" as never);
    vi.spyOn(service as never, "ensureSuperadmin" as never).mockResolvedValue(
      undefined as never,
    );

    const first = await service.authenticateHandoff(token);
    expect(first).toEqual({ userId: "u1", base: "member" });
    expect(replay.bindUser).toHaveBeenCalled();

    await expect(service.authenticateHandoff(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(replay.tryBegin).toHaveBeenCalledTimes(2);
  });
});
