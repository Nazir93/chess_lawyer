import { beforeEach, describe, expect, it, vi } from "vitest";
import { TelegramWebhookService } from "./telegram-webhook.service.js";

describe("TelegramWebhookService", () => {
  const updates = { claim: vi.fn() };
  const users = { findIdByTelegramId: vi.fn() };
  const bot = { sendMessage: vi.fn() };
  const principals = { loadByUserId: vi.fn() };
  const miniAppAuth = {
    issueHandoffUrl: vi.fn().mockReturnValue("https://app.example/?handoff=tok"),
  };
  const events = { listUpcomingSummaries: vi.fn() };
  const config = { get: vi.fn().mockReturnValue("https://app.example") };

  let service: TelegramWebhookService;

  beforeEach(() => {
    vi.clearAllMocks();
    events.listUpcomingSummaries.mockResolvedValue([]);
    service = new TelegramWebhookService(
      updates as never,
      users as never,
      bot as never,
      principals as never,
      miniAppAuth as never,
      events as never,
      config as never,
    );
  });

  it("ignores unclaimed duplicates", async () => {
    updates.claim.mockResolvedValue(false);
    await service.handleUpdate({
      update_id: 1,
      message: { text: "/start", chat: { id: 1, type: "private" }, from: { id: 2 } },
    });
    expect(bot.sendMessage).not.toHaveBeenCalled();
  });

  it("replies /start for unknown telegram user as visitor", async () => {
    updates.claim.mockResolvedValue(true);
    users.findIdByTelegramId.mockResolvedValue(null);
    await service.handleUpdate({
      update_id: 2,
      message: {
        text: "/start",
        chat: { id: 10, type: "private" },
        from: { id: 99 },
      },
    });
    expect(bot.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        chatId: 10,
        text: expect.stringContaining("приглашени"),
      }),
    );
    expect(events.listUpcomingSummaries).not.toHaveBeenCalled();
  });

  it("ignores /start in group chats so handoff links stay private", async () => {
    updates.claim.mockResolvedValue(true);
    await service.handleUpdate({
      update_id: 4,
      message: {
        text: "/start",
        chat: { id: -100, type: "supergroup" },
        from: { id: 99 },
      },
    });
    expect(bot.sendMessage).not.toHaveBeenCalled();
  });

  it("handles /help", async () => {
    updates.claim.mockResolvedValue(true);
    await service.handleUpdate({
      update_id: 3,
      message: { text: "/help", chat: { id: 10, type: "private" }, from: { id: 1 } },
    });
    expect(bot.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining("/start") }),
    );
  });

  it("sends nearest upcoming card after /start for members", async () => {
    updates.claim.mockResolvedValue(true);
    users.findIdByTelegramId.mockResolvedValue("user-1");
    principals.loadByUserId.mockResolvedValue({
      base: "member",
      applicationStatus: null,
    });
    events.listUpcomingSummaries.mockResolvedValue([
      {
        id: "evt-1",
        title: "Клубный вечер, 25 ноября",
        startAt: "2026-11-25T16:00:00.000Z",
        regulation: "5 туров, блиц 5'+3\"",
      },
    ]);

    await service.handleUpdate({
      update_id: 5,
      message: {
        text: "/start",
        chat: { id: 10, type: "private" },
        from: { id: 42 },
      },
    });

    expect(bot.sendMessage).toHaveBeenCalledTimes(2);
    expect(bot.sendMessage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        text: expect.stringContaining("Lawyer Chess Club"),
      }),
    );
    expect(bot.sendMessage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        text: expect.stringContaining("Клубный вечер, 25 ноября"),
      }),
    );
    expect(bot.sendMessage.mock.calls[1][0].text).toContain("🎯");
    expect(bot.sendMessage.mock.calls[1][0].text.toLowerCase()).not.toContain("взнос");
  });

  it("does not send event card for candidates", async () => {
    updates.claim.mockResolvedValue(true);
    users.findIdByTelegramId.mockResolvedValue("user-2");
    principals.loadByUserId.mockResolvedValue({
      base: "candidate",
      applicationStatus: "submitted",
    });

    await service.handleUpdate({
      update_id: 6,
      message: {
        text: "/start",
        chat: { id: 11, type: "private" },
        from: { id: 43 },
      },
    });

    expect(bot.sendMessage).toHaveBeenCalledTimes(1);
    expect(events.listUpcomingSummaries).not.toHaveBeenCalled();
  });
});
