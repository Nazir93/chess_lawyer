import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATES, renderTemplate } from "./default-templates.js";

describe("event.cancelled template (spec 0077)", () => {
  it("is wired and renders title and reason placeholders", () => {
    const meta = DEFAULT_TEMPLATES["event.cancelled"];
    expect(meta?.wired).toBe(true);
    const body = meta!.defaultBody;
    const text = renderTemplate(
      body,
      {
        title: "Рапид",
        reason: " Плохая погода",
        startAt: "20 дек., 18:00",
        venue: "Кофейня",
        address: "ул. Тверская, 1",
        format: "tournament",
        timeControl: "5+3",
      },
      meta!.allowedPlaceholders,
    );
    expect(text).toContain("Рапид");
    expect(text).toContain("Плохая погода");
  });

  it("keeps hard coded fallback shape when reason empty", () => {
    const meta = DEFAULT_TEMPLATES["event.cancelled"]!;
    const text = renderTemplate(
      meta.defaultBody,
      { title: "Блиц", reason: "", startAt: "" },
      meta.allowedPlaceholders,
    );
    expect(text).toMatch(/Блиц/);
  });
});
