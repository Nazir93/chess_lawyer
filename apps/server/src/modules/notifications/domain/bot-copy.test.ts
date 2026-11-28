import { describe, expect, it } from "vitest";
import {
  applicationNotifyText,
  helpMessage,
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
      "Добро пожаловать",
    );
    expect(
      startMessage({ base: "blocked", applicationStatus: null }).withAppButton,
    ).toBe(false);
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
