import { describe, expect, it, vi } from "vitest";
import { BotSetupService } from "./bot-setup.service.js";

describe("BotSetupService (ref 01 / spec 0011)", () => {
  it("sets name, menu button, and descriptions from i18n when token present", async () => {
    const bot = {
      setMyName: vi.fn().mockResolvedValue({ ok: true }),
      setChatMenuButton: vi.fn().mockResolvedValue({ ok: true }),
      setMyDescription: vi.fn().mockResolvedValue({ ok: true }),
      setMyShortDescription: vi.fn().mockResolvedValue({ ok: true }),
      setWebhook: vi.fn().mockResolvedValue({ ok: true }),
    };
    const config = {
      get: vi.fn((key: string) => {
        if (key === "ROLE") return "api";
        if (key === "TELEGRAM_BOT_TOKEN") return "token";
        if (key === "APP_ORIGIN") return "https://app.example.test";
        if (key === "TELEGRAM_WEBHOOK_URL") return "";
        if (key === "TELEGRAM_WEBHOOK_SECRET") return "";
        return undefined;
      }),
    };
    const service = new BotSetupService(bot as never, config as never);
    await service.onModuleInit();
    expect(bot.setMyName).toHaveBeenCalledWith("Lawyer Chess Club");
    expect(bot.setChatMenuButton).toHaveBeenCalledWith(
      "https://app.example.test",
      "Открыть приложение",
    );
    expect(bot.setMyDescription).toHaveBeenCalledWith(
      expect.stringMatching(/Старт[\s\S]*приложени/),
    );
    expect(bot.setMyDescription.mock.calls[0][0].length).toBeLessThanOrEqual(512);
    expect(bot.setMyShortDescription).toHaveBeenCalledWith(
      expect.stringMatching(/приглашени/),
    );
    expect(bot.setWebhook).not.toHaveBeenCalled();
  });

  it("skips setup when token empty", async () => {
    const bot = {
      setMyName: vi.fn(),
      setChatMenuButton: vi.fn(),
      setMyDescription: vi.fn(),
      setMyShortDescription: vi.fn(),
      setWebhook: vi.fn(),
    };
    const config = {
      get: vi.fn((key: string) => {
        if (key === "ROLE") return "api";
        if (key === "TELEGRAM_BOT_TOKEN") return "";
        return undefined;
      }),
    };
    const service = new BotSetupService(bot as never, config as never);
    await service.onModuleInit();
    expect(bot.setMyName).not.toHaveBeenCalled();
  });
});
