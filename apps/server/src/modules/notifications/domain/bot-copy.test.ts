import { describe, expect, it } from "vitest";
import {
  applicationNotifyText,
  helpMessage,
  startEventCard,
  startMessage,
  templateForTopic,
} from "./bot-copy.js";

describe("bot-copy", () => {
  it("startMessage differs by principal base", () => {
    expect(
      startMessage({ base: "visitor", applicationStatus: null }).withAppButton,
    ).toBe(true);
    expect(
      startMessage({ base: "candidate", applicationStatus: "submitted" }).text,
    ).toContain("на рассмотрении");
    expect(startMessage({ base: "member", applicationStatus: null }).text).toContain(
      "Lawyer Chess Club",
    );
    expect(
      startMessage({ base: "blocked", applicationStatus: null }).withAppButton,
    ).toBe(false);
  });

  it("startEventCard lists title, when, regulation without fee", () => {
    const text = startEventCard({
      title: "Клубный вечер, 25 ноября",
      whenLabel: "25 нояб. 2026 г., 19:00",
      regulation: "5 туров, блиц 5'+3\"",
    });
    expect(text).toContain("Клубный вечер, 25 ноября");
    expect(text).toContain("📅");
    expect(text).toContain("🎯");
    expect(text.toLowerCase()).not.toContain("взнос");
  });

  it("applicationNotifyText has no candidateData fields", () => {
    const text = applicationNotifyText("application.approved", "ок");
    expect(text).toContain("одобрена");
    expect(text.toLowerCase()).not.toContain("fullName");
  });

  it("help and templates", () => {
    expect(helpMessage()).toContain("/start");
    expect(templateForTopic("application.rejected")).toBe("application.rejected");
  });
});
