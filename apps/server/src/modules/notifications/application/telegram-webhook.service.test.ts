import { beforeEach, describe, expect, it, vi } from "vitest";
import { TelegramWebhookService } from "./telegram-webhook.service.js";

describe("TelegramWebhookService", () => {
  const updates = { claim: vi.fn() };
  const users = { findIdByTelegramId: vi.fn() };
  const bot = { sendMessage: vi.fn(), sendPhoto: vi.fn() };
  const principals = { loadByUserId: vi.fn() };
  const miniAppAuth = {
    issueHandoffUrl: vi.fn().mockReturnValue("https://app.example/?handoff=tok"),
  };
  const config = {
    get: vi.fn((key: string) => {
      if (key === "APP_ORIGIN") return "https://app.example";
      if (key === "PUBLIC_FILE_BASE_URL") return "";
      return "https://app.example";
    }),
  };
  const events = { listUpcomingSummaries: vi.fn().mockResolvedValue([]) };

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
      config as never,
      events as never,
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

  it("sends nearest evening card for active member /start", async () => {
    updates.claim.mockResolvedValue(true);
    users.findIdByTelegramId.mockResolvedValue("user-1");
    principals.loadByUserId.mockResolvedValue({
      base: "member",
      applicationStatus: null,
    });
    events.listUpcomingSummaries.mockResolvedValue([
      {
        id: "ev-1",
        title: "Рапид в центре",
        venueName: "Кофейня",
        startAt: "2026-12-20T15:00:00.000Z",
        regulation: "5 туров · швейцарка",
        coverFileId: null,
      },
    ]);
    await service.handleUpdate({
      update_id: 5,
      message: {
        text: "/start",
        chat: { id: 20, type: "private" },
        from: { id: 7 },
      },
    });
    expect(bot.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("Ближайший вечер"),
      }),
    );
    expect(bot.sendPhoto).not.toHaveBeenCalled();
  });
});
