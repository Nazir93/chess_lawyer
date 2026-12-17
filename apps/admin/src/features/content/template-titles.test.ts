import { describe, expect, it } from "vitest";
import { messageTemplateTitle } from "./template-titles.js";

describe("messageTemplateTitle (0079 AC-4)", () => {
  it("returns Russian titles for known keys", () => {
    expect(messageTemplateTitle("application.submitted")).toBe("Заявка отправлена");
    expect(messageTemplateTitle("event.announce")).toBe("Анонс мероприятия");
  });

  it("falls back to the technical key", () => {
    expect(messageTemplateTitle("unknown.key")).toBe("unknown.key");
  });
});
